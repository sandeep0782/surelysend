import mongoose from "mongoose";

import VoiceCampaign from "../models/VoiceCampaign.js";
import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";
import VoiceCall from "../models/VoiceCall.js";
import VoiceConversation from "../models/VoiceConversation.js";

import {
  claimVoiceRun,
  VOICE_WORKER_ID,
  VOICE_LEASE_MS,
  VoiceLeaseLostError,
} from "./voiceCampaignLeaseService.js";

import {
  withVoiceRunTransaction,
} from "./voiceCampaignTransactionService.js";

import {
  dispatchPlivoCampaignCall,
} from "./telephony/plivoCampaignCallService.js";

const terminalStatuses = [
  "completed",
  "failed",
  "cancelled",
  "busy",
  "no-answer",
];

async function reconcileLiveRun(
  runId: string,
  organizationId: string,
  failureToken?: string,
): Promise<void> {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const filter = {
        _id: runId,
        organization: organizationId,
        mode: "telephone_live",
        status: "running",
      };

      const run = await VoiceCampaignRun.findOne(filter)
        .session(session);

      if (!run) return;

      const expired =
        !run.leaseExpiresAt ||
        new Date(run.leaseExpiresAt).getTime() <= Date.now();

      const ownedFailure = Boolean(
        failureToken &&
        run.executionToken === failureToken &&
        run.workerId === VOICE_WORKER_ID
      );

      const recipient = await VoiceCampaignRunRecipient.findOne({
        organization: organizationId,
        campaign: run.campaign,
        run: runId,
        mode: "telephone_live",
      }).session(session);

      const call = await VoiceCall.findOne({
        organization: organizationId,
        campaign: run.campaign,
        run: runId,
        telephonyProvider: "plivo",
        simulated: false,
        attemptNumber: 1,
      }).session(session);

      if (call && !terminalStatuses.includes(call.status)) {
        const actualCallCount =
          call.providerRequestId || call.providerCallId ? 1 : 0;

        const changes: Record<string, unknown> = {};

        if ((run.actualCallCount || 0) !== actualCallCount) {
          changes.actualCallCount = actualCallCount;
        }

        if ((expired || ownedFailure) && !run.lastError) {
          changes.lastError =
            "Awaiting terminal Plivo callback. Automatic redial disabled.";
        }

        if (Object.keys(changes).length) {
          await VoiceCampaignRun.updateOne(filter, {
            $set: changes,
          }, { session });
        }

        return;
      }

      if (!call && !expired && !ownedFailure) return;

      const now = new Date();
      const completed = call?.status === "completed";
      const cancelled = call?.status === "cancelled";

      let outcome = call?.status === "no-answer"
        ? "no-answer"
        : "pending";

      if (completed && call?.conversation) {
        const conversation = await VoiceConversation.findOne({
          _id: call.conversation,
          organization: organizationId,
          analysisStatus: "completed",
        }).session(session);

        if (conversation?.outcome) {
          outcome = conversation.outcome;
        }
      }

      const errorMessage = completed
        ? ""
        : call
          ? "Live call ended: " + call.status
          : "Pilot call was not dispatched. Check eligibility, calling window and live-call lock.";

      if (recipient) {
        await VoiceCampaignRunRecipient.updateOne({
          _id: recipient._id,
          organization: organizationId,
          run: runId,
          mode: "telephone_live",
          status: { $in: ["pending", "processing"] },
        }, {
          $set: {
            status: completed
              ? "completed"
              : cancelled
                ? "cancelled"
                : "failed",
            outcome,
            attempts: call?.dispatchStartedAt ? 1 : 0,
            retryCount: 0,
            lastAttemptAt: call?.dispatchStartedAt || null,
            lastCallStatus: call?.status || "",
            durationSeconds: call?.durationSeconds || 0,
            conversation: call?.conversation || null,
            completedAt: call?.endedAt || now,
            nextAttemptAt: null,
            workerId: "",
            executionToken: "",
            processingLeaseExpiresAt: null,
            errorMessage,
          },
        }, { session, runValidators: true });
      }

      const finalStatus = completed ? "completed" : "failed";

      await VoiceCampaignRun.updateOne(filter, {
        $set: {
          status: finalStatus,
          eligibleCount: call ? 1 : 0,
          actualCallCount:
            call?.providerRequestId || call?.providerCallId ? 1 : 0,
          completedCount: completed ? 1 : 0,
          simulatedCount: 0,
          failedCount: !completed && !cancelled ? 1 : 0,
          cancelledCount: cancelled ? 1 : 0,
          completedAt: now,
          workerId: "",
          executionToken: "",
          leaseExpiresAt: null,
          lastError: errorMessage,
        },
      }, { session, runValidators: true });

      await VoiceCampaign.updateOne({
        _id: run.campaign,
        organization: organizationId,
        executionMode: "telephone_live",
        status: "running",
      }, {
        $set: {
          status: finalStatus,
          completedAt: now,
        },
      }, { session, runValidators: true });
    });
  } finally {
    await session.endSession();
  }
}

export async function reconcileLiveVoiceCampaignRuns(): Promise<void> {
  const runs = await VoiceCampaignRun.find({
    mode: "telephone_live",
    status: "running",
  })
    .select("_id organization")
    .sort({ createdAt: 1 })
    .limit(20)
    .lean();

  for (const run of runs) {
    await reconcileLiveRun(
      String(run._id),
      String(run.organization)
    );
  }
}

export async function processVoiceCampaignLive(
  runId: string,
  organizationId: string,
): Promise<void> {
  if (process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED !== "true") return;

  const run = await claimVoiceRun(
    runId,
    organizationId,
    "telephone_live"
  );

  if (!run) return;

  const executionToken = run.executionToken;

  try {
    const recipient = await withVoiceRunTransaction(
      runId,
      organizationId,
      executionToken,

      async session => {
        const now = new Date();

        await VoiceCampaignRun.updateOne({
          _id: runId,
          organization: organizationId,
          executionToken,
          mode: "telephone_live",
          startedAt: null,
        }, {
          $set: { startedAt: now },
        }, { session });

        const claimed = await VoiceCampaignRunRecipient.findOneAndUpdate({
          organization: organizationId,
          campaign: run.campaign,
          run: runId,
          mode: "telephone_live",
          status: "pending",
          attempts: 0,
        }, {
          $set: {
            status: "processing",
            workerId: VOICE_WORKER_ID,
            executionToken,
            startedAt: now,
            processingLeaseExpiresAt: new Date(
              now.getTime() + VOICE_LEASE_MS
            ),
          },
        }, {
          session,
          returnDocument: "after",
          runValidators: true,
        });

        if (!claimed) {
          throw new Error("Pilot recipient unavailable.");
        }

        return claimed;
      },

      "telephone_live"
    );

    await dispatchPlivoCampaignCall({
      organizationId,
      runId,
      runRecipientId: String(recipient._id),
      executionToken,
    });

    // The worker will reconcile terminal status on subsequent polls.
    await reconcileLiveRun(runId, organizationId);

  } catch (error) {
    if (error instanceof VoiceLeaseLostError) return;

    console.error("[VOICE CAMPAIGN LIVE] Dispatch interrupted.", {
      runId,
      error: error instanceof Error ? error.name : "Unknown error",
    });

    // If a provider submission exists, retain it for reconciliation.
    // Never automatically submit a second call.
    await reconcileLiveRun(
      runId,
      organizationId,
      executionToken
    );
  }
}
