import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";

import {
  withVoiceRunTransaction,
} from "./voiceCampaignTransactionService.js";

import {
  VOICE_WORKER_ID,
  VoiceLeaseLostError,
} from "./voiceCampaignLeaseService.js";

interface DeferVoiceCampaignInput {
  organizationId: string;
  runId: string;
  executionToken: string;
  nextExecutionAt: Date;
  reason:
    | "outside-calling-window"
    | "daily-limit-reached"
    | "retry-wait";
}

export async function deferVoiceCampaign(
  input: DeferVoiceCampaignInput
): Promise<void> {
  const {
    organizationId,
    runId,
    executionToken,
    nextExecutionAt,
    reason,
  } = input;

  if (
    !Number.isFinite(nextExecutionAt.getTime()) ||
    nextExecutionAt.getTime() <= Date.now()
  ) {
    throw new Error("Invalid campaign deferral time.");
  }

  await withVoiceRunTransaction(
    runId,
    organizationId,
    executionToken,

    async session => {
      const now = new Date();

      await VoiceCampaignRunRecipient.updateMany(
        {
          organization: organizationId,
          run: runId,
          mode: "telephone_simulation",
          status: "processing",
          workerId: VOICE_WORKER_ID,
          executionToken,
        },
        {
          $set: {
            status: "pending",
            workerId: "",
            executionToken: "",
            processingLeaseExpiresAt: null,
          },
        },
        { session }
      );

      const result = await VoiceCampaignRun.updateOne(
        {
          _id: runId,
          organization: organizationId,
          mode: "telephone_simulation",
          status: "running",
          workerId: VOICE_WORKER_ID,
          executionToken,
        },
        {
          $set: {
            status: "queued",
            nextExecutionAt,
            deferredAt: now,
            deferralReason: reason,
            workerId: "",
            executionToken: "",
            heartbeatAt: null,
            leaseExpiresAt: null,
            lastError: "",
          },
        },
        {
          session,
          runValidators: true,
        }
      );

      if (result.matchedCount !== 1) {
        throw new VoiceLeaseLostError();
      }
    },

    "telephone_simulation"
  );

  console.log("[VOICE CAMPAIGN] Deferred", {
    runId,
    reason,
    nextExecutionAt: nextExecutionAt.toISOString(),
  });
}
