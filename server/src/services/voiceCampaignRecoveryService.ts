import {
  reconcileTelephoneCampaignCalls,
} from "./telephony/voiceCampaignCallReconciliation.js";

import mongoose from "mongoose";

import VoiceCampaign from "../models/VoiceCampaign.js";
import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";

import {
  VOICE_LEASE_MS,
  VOICE_MAX_RECOVERIES,
} from "./voiceCampaignLeaseService.js";

export async function recoverExpiredVoiceRuns(): Promise<void> {
  const now = new Date();

  const expiredFilter = {
    mode: {
      $in: ["dry_run", "telephone_simulation"],
    },
    status: "running",
    $or: [
      { leaseExpiresAt: { $lte: now } },
      {
        leaseExpiresAt: null,
        updatedAt: {
          $lte: new Date(now.getTime() - VOICE_LEASE_MS),
        },
      },
    ],
  };

  const expiredRuns = await VoiceCampaignRun.find(
    expiredFilter
  )
    .sort({ updatedAt: 1 })
    .limit(20)
    .select("_id organization campaign")
    .lean();

  for (const candidate of expiredRuns) {
    const session = await mongoose.startSession();

    try {
      const result = await session.withTransaction(
        async () => {
          const run = await VoiceCampaignRun.findOneAndUpdate(
            {
              ...expiredFilter,
              _id: candidate._id,
              organization: candidate.organization,
              campaign: candidate.campaign,
            },
            {
              $set: {
                workerId: "",
                executionToken: "",
                heartbeatAt: null,
                leaseExpiresAt: null,
                lastRecoveredAt: new Date(),
              },
              $inc: { recoveryCount: 1 },
            },
            {
              session,
              returnDocument: "after",
            },
          );

          if (!run) return null;

          const campaignFilter = {
            _id: run.campaign,
            organization: run.organization,
            executionMode: run.mode,
            status: "running",
          };

          const campaign = await VoiceCampaign.exists(
            campaignFilter
          ).session(session);

          if (!campaign) {
            throw new Error("Running campaign not found.");
          }

          const recipientFilter = {
            organization: run.organization,
            campaign: run.campaign,
            run: run._id,
            mode: run.mode,
          };

          const runFilter = {
            _id: run._id,
            organization: run.organization,
            campaign: run.campaign,
            mode: run.mode,
            status: "running",
          };

          if (
            run.mode === "telephone_simulation" &&
            run.recoveryCount > VOICE_MAX_RECOVERIES
          ) {
            await reconcileTelephoneCampaignCalls({
              organizationId: run.organization.toString(),
              campaignId: run.campaign.toString(),
              runId: run._id.toString(),
              terminalStatus: "failed",
              reason: "Maximum recovery attempts exceeded.",
              session,
            });
          }

          if (run.recoveryCount > VOICE_MAX_RECOVERIES) {
            const completedAt = new Date();

            await VoiceCampaignRunRecipient.updateMany(
              {
                ...recipientFilter,
                status: { $in: ["pending", "processing"] },
              },
              {
                $set: {
                  status: "failed",
                  outcome: "not-tested",
                  nextAttemptAt: null,
                  completedAt,
                  workerId: "",
                  executionToken: "",
                  processingLeaseExpiresAt: null,
                  errorMessage: "Recovery limit exceeded.",
                },
              },
              { session },
            );

            const totalRecipients =
              await VoiceCampaignRunRecipient.countDocuments(
                recipientFilter
              ).session(session);

            const simulatedCount =
              await VoiceCampaignRunRecipient.countDocuments({
                ...recipientFilter,
                status: "simulated",
              }).session(session);

            const skippedCount =
              await VoiceCampaignRunRecipient.countDocuments({
                ...recipientFilter,
                status: "skipped",
              }).session(session);

            const failedCount =
              await VoiceCampaignRunRecipient.countDocuments({
                ...recipientFilter,
                status: "failed",
              }).session(session);

            const cancelledCount =
              await VoiceCampaignRunRecipient.countDocuments({
                ...recipientFilter,
                status: "cancelled",
              }).session(session);

            await VoiceCampaignRun.updateOne(
              runFilter,
              {
                $set: {
                  status: "failed",
                  completedAt,
                  nextExecutionAt: null,
                  deferredAt: null,
                  deferralReason: "",
                  totalRecipients,
                  eligibleCount: simulatedCount,
                  simulatedCount,
                  skippedCount,
                  failedCount,
                  cancelledCount,
                  lastError: "Maximum recovery attempts exceeded.",
                },
              },
              { session },
            );

            const updated = await VoiceCampaign.updateOne(
              campaignFilter,
              {
                $set: {
                  status: "failed",
                  completedAt,
                },
              },
              { session },
            );

            if (updated.matchedCount !== 1) {
              throw new Error("Campaign recovery conflict.");
            }

            return {
              status: "failed",
              recoveryCount: run.recoveryCount,
            };
          }

          await VoiceCampaignRunRecipient.updateMany(
            {
              ...recipientFilter,
              status: "processing",
            },
            {
              $set: {
                status: "pending",
                outcome: "pending",
                workerId: "",
                executionToken: "",
                processingLeaseExpiresAt: null,
                startedAt: null,
                completedAt: null,
                errorMessage: "",
                skipReason: "",
              },
              $inc: { recoveryCount: 1 },
            },
            { session },
          );

          await VoiceCampaignRun.updateOne(
            runFilter,
            {
              $set: {
                status: "queued",
                completedAt: null,
                nextExecutionAt: null,
                deferredAt: null,
                deferralReason: "",
                lastError: "",
              },
            },
            { session },
          );

          return {
            status: "queued",
            recoveryCount: run.recoveryCount,
          };
        },
        {
          readPreference: "primary",
          readConcern: { level: "snapshot" },
          writeConcern: { w: "majority" },
          maxCommitTimeMS: 10000,
        },
      );

      if (result) {
        console.log("[VOICE CAMPAIGN RECOVERY]", {
          runId: candidate._id.toString(),
          ...result,
        });
      }
    } catch (error) {
      console.error("[VOICE CAMPAIGN RECOVERY] Failed", {
        runId: candidate._id.toString(),
        error: error instanceof Error
          ? error.message
          : "Unknown error",
      });
    } finally {
      await session.endSession();
    }
  }
}
