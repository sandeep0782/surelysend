import mongoose, {
  Types,
  type ClientSession,
} from "mongoose";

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
  CampaignDispatchDeferredError,
} from "./voiceCampaignLimitsService.js";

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

const NEXT_CALL_DELAY_MS = 5000;

async function getRunStatistics(
  organizationId: string,
  runId: string,
  session: ClientSession
) {
  const grouped = await VoiceCampaignRunRecipient.aggregate([
    {
      $match: {
        organization: new Types.ObjectId(organizationId),
        run: new Types.ObjectId(runId),
        mode: "telephone_live",
      },
    },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]).session(session);

  const counts = new Map<string, number>(
    grouped.map(item => [item._id, item.count])
  );

  const callFilter = {
    organization: organizationId,
    run: runId,
    telephonyProvider: "plivo",
    simulated: false,
  };

  const eligibleCount = await VoiceCall.countDocuments(
    callFilter
  ).session(session);

  const actualCallCount = await VoiceCall.countDocuments({
    ...callFilter,
    $or: [
      { providerRequestId: { $gt: "" } },
      { providerCallId: { $gt: "" } },
    ],
  }).session(session);

  return {
    totalRecipients: [...counts.values()].reduce(
      (sum, count) => sum + count, 0
    ),
    pendingCount: counts.get("pending") || 0,
    processingCount: counts.get("processing") || 0,
    eligibleCount,
    actualCallCount,
    completedCount: counts.get("completed") || 0,
    failedCount: counts.get("failed") || 0,
    cancelledCount: counts.get("cancelled") || 0,
    skippedCount: counts.get("skipped") || 0,
    simulatedCount: 0,
  };
}

async function advanceLiveRun(
  runId: string,
  organizationId: string,
  session: ClientSession
) {
  const filter = {
    _id: runId,
    organization: organizationId,
    mode: "telephone_live",
    status: "running",
  };

  const run = await VoiceCampaignRun.findOne(filter)
    .session(session);

  if (!run) return;

  let result = await getRunStatistics(
    organizationId, runId, session
  );

  if (result.totalRecipients !== run.totalRecipients) {
    throw new Error("Live recipient snapshot count mismatch.");
  }

  if (result.processingCount > 0) return;

  if (run.controlRequest === "cancel") {
    await VoiceCampaignRunRecipient.updateMany({
      organization: organizationId,
      run: runId,
      mode: "telephone_live",
      status: "pending",
    }, {
      $set: {
        status: "cancelled",
        outcome: "not-tested",
        completedAt: new Date(),
        nextAttemptAt: null,
        skipReason: "Campaign cancelled by user.",
      },
    }, { session });

    result = await getRunStatistics(
      organizationId, runId, session
    );
  }

  const {
    pendingCount,
    processingCount,
    ...statistics
  } = result;

  const leaseChanges = {
    controlRequest: "",
    workerId: "",
    executionToken: "",
    heartbeatAt: null,
    leaseExpiresAt: null,
    deferralReason: "",
    deferredAt: null,
  };

  if (run.controlRequest === "pause" && pendingCount > 0) {
    const now = new Date();

    await VoiceCampaignRun.updateOne(filter, {
      $set: {
        ...statistics,
        ...leaseChanges,
        status: "paused",
        pausedAt: now,
        completedAt: null,
        nextExecutionAt: null,
        lastError: "",
      },
      $inc: { pauseCount: 1 },
    }, { session, runValidators: true });

    await VoiceCampaign.updateOne({
      _id: run.campaign,
      organization: organizationId,
      executionMode: "telephone_live",
      status: "running",
    }, {
      $set: { status: "paused" },
    }, { session, runValidators: true });

    return;
  }

  if (pendingCount > 0) {
    // Release the run for the next recipient only after
    // the preceding call has reached a terminal state.
    await VoiceCampaignRun.updateOne(filter, {
      $set: {
        ...statistics,
        ...leaseChanges,
        status: "queued",
        completedAt: null,
        nextExecutionAt: new Date(
          Date.now() + NEXT_CALL_DELAY_MS
        ),
        lastError: "",
      },
    }, { session, runValidators: true });

    return;
  }

  const now = new Date();

  const finalStatus = run.controlRequest === "cancel"
    ? "cancelled"
    : statistics.failedCount + statistics.cancelledCount > 0
      ? "failed" : "completed";

  await VoiceCampaignRun.updateOne(filter, {
    $set: {
      ...statistics,
      ...leaseChanges,
      status: finalStatus,
      nextExecutionAt: null,
      completedAt: now,
      ...(finalStatus === "cancelled"
        ? { cancelledAt: now }
        : {}),
      lastError: finalStatus === "failed"
        ? "One or more recipients did not complete."
        : "",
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
}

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

      const expired = !run.leaseExpiresAt ||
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
        status: "processing",
      }).session(session);

      if (!recipient) {
        if (!expired && !ownedFailure) return;

        const activeCall = await VoiceCall.exists({
          organization: organizationId,
          run: runId,
          liveTestLock: "plivo-live-test",
        }).session(session);

        if (!activeCall) {
          await advanceLiveRun(
            runId, organizationId, session
          );
        }

        return;
      }

      const call = await VoiceCall.findOne({
        organization: organizationId,
        campaign: run.campaign,
        run: runId,
        runRecipient: recipient._id,
        telephonyProvider: "plivo",
        simulated: false,
        attemptNumber: 1,
      }).session(session);

      if (call && !terminalStatuses.includes(call.status)) {
        const changes: Record<string, unknown> = {};

        if (call.providerCallId || call.providerRequestId) {
          const actualCallCount = await VoiceCall.countDocuments({
            organization: organizationId,
            run: runId,
            telephonyProvider: "plivo",
            simulated: false,
            $or: [
              { providerCallId: { $gt: "" } },
              { providerRequestId: { $gt: "" } },
            ],
          }).session(session);

          if ((run.actualCallCount || 0) !== actualCallCount) {
            changes.actualCallCount = actualCallCount;
          }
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

      if (!call && run.controlRequest) {
        await VoiceCampaignRunRecipient.updateOne({
          _id: recipient._id,
          organization: organizationId,
          run: runId,
          status: "processing",
        }, {
          $set: {
            status: "pending",
            workerId: "",
            executionToken: "",
            processingLeaseExpiresAt: null,
            startedAt: null,
          },
        }, { session });

        await advanceLiveRun(
          runId, organizationId, session
        );
        return;
      }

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

      await VoiceCampaignRunRecipient.updateOne({
        _id: recipient._id,
        organization: organizationId,
        run: runId,
        mode: "telephone_live",
        status: "processing",
      }, {
        $set: {
          status: completed
            ? "completed"
            : cancelled ? "cancelled" : "failed",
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
          errorMessage: completed ? "" : call
            ? "Live call ended: " + call.status
            : "Recipient was not dispatched. Check contact eligibility and configuration.",
        },
      }, { session, runValidators: true });

      await advanceLiveRun(
        runId, organizationId, session
      );
    });
  } finally {
    await session.endSession();
  }
}

async function deferLiveRun(input: {
  runId: string;
  organizationId: string;
  recipientId: string;
  executionToken: string;
  nextExecutionAt: Date;
  reason: string;
}) {
  await withVoiceRunTransaction(
    input.runId,
    input.organizationId,
    input.executionToken,
    async session => {
      const call = await VoiceCall.exists({
        organization: input.organizationId,
        run: input.runId,
        runRecipient: input.recipientId,
      }).session(session);

      if (call) {
        throw new Error(
          "An existing call must be reconciled before continuing."
        );
      }

      await VoiceCampaignRunRecipient.updateOne({
        _id: input.recipientId,
        organization: input.organizationId,
        run: input.runId,
        status: "processing",
        executionToken: input.executionToken,
      }, {
        $set: {
          status: "pending",
          workerId: "",
          executionToken: "",
          processingLeaseExpiresAt: null,
          startedAt: null,
          nextAttemptAt: input.nextExecutionAt,
        },
      }, { session });

      const requested = await VoiceCampaignRun.exists({
        _id: input.runId,
        organization: input.organizationId,
        controlRequest: { $in: ["pause", "cancel"] },
      }).session(session);

      if (requested) {
        await advanceLiveRun(
          input.runId, input.organizationId, session
        );
        return;
      }

      await VoiceCampaignRun.updateOne({
        _id: input.runId,
        organization: input.organizationId,
        executionToken: input.executionToken,
        status: "running",
      }, {
        $set: {
          status: "queued",
          workerId: "",
          executionToken: "",
          heartbeatAt: null,
          leaseExpiresAt: null,
          nextExecutionAt: input.nextExecutionAt,
          deferredAt: new Date(),
          deferralReason: input.reason,
        },
      }, { session, runValidators: true });
    },
    "telephone_live"
  );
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
  if (process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED !== "true") {
    return;
  }

  // Share the existing single-call lock with individual tests.
  if (await VoiceCall.exists({
    liveTestLock: "plivo-live-test",
  })) return;

  const run = await claimVoiceRun(
    runId,
    organizationId,
    "telephone_live"
  );

  if (!run) return;

  const executionToken = run.executionToken;
  let recipientId = "";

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
          startedAt: null,
        }, {
          $set: { startedAt: now },
        }, { session });

        const requested = await VoiceCampaignRun.exists({
          _id: runId,
          organization: organizationId,
          executionToken,
          controlRequest: { $in: ["pause", "cancel"] },
        }).session(session);

        if (requested) return null;

        return VoiceCampaignRunRecipient.findOneAndUpdate({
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
          sort: { createdAt: 1, _id: 1 },
          session,
          returnDocument: "after",
          runValidators: true,
        });
      },
      "telephone_live"
    );

    if (!recipient) {
      await reconcileLiveRun(
        runId, organizationId, executionToken
      );
      return;
    }

    recipientId = String(recipient._id);

    await dispatchPlivoCampaignCall({
      organizationId,
      runId,
      runRecipientId: recipientId,
      executionToken,
    });

    await reconcileLiveRun(runId, organizationId);

  } catch (error) {
    if (error instanceof VoiceLeaseLostError) return;

    const duplicate = error as {
      code?: number;
      keyPattern?: Record<string, unknown>;
    };

    if (
      recipientId &&
      (
        error instanceof CampaignDispatchDeferredError ||
        (duplicate.code === 11000 &&
          duplicate.keyPattern?.liveTestLock)
      )
    ) {
      const decision =
        error instanceof CampaignDispatchDeferredError
          ? error.decision
          : {
              nextExecutionAt: new Date(Date.now() + 5000),
              reason: "retry-wait",
            };

      await deferLiveRun({
        runId,
        organizationId,
        recipientId,
        executionToken,
        nextExecutionAt: decision.nextExecutionAt,
        reason: decision.reason,
      });

      return;
    }

    console.error("[VOICE CAMPAIGN LIVE] Recipient interrupted.", {
      runId,
      error: error instanceof Error ? error.name : "Unknown error",
    });

    await reconcileLiveRun(
      runId,
      organizationId,
      executionToken
    );
  }
}
