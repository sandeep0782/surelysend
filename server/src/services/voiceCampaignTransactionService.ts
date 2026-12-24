import mongoose, {
  Types,
  type ClientSession,
} from "mongoose";

import VoiceCampaignRun from "../models/VoiceCampaignRun.js";

import {
  VOICE_WORKER_ID,
  VOICE_LEASE_MS,
  VoiceLeaseLostError,
  type VoiceExecutionMode,
} from "./voiceCampaignLeaseService.js";

export async function withVoiceRunTransaction<T>(
  runId: string,
  organizationId: string,
  executionToken: string,
  operation: (session: ClientSession) => Promise<T>,
  mode: VoiceExecutionMode = "dry_run",
): Promise<T> {
  if (
    !Types.ObjectId.isValid(runId) ||
    !Types.ObjectId.isValid(organizationId) ||
    !executionToken
  ) {
    throw new Error("Invalid voice execution context.");
  }

  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(
      async () => {
        const now = new Date();

        const locked = await VoiceCampaignRun.updateOne(
          {
            _id: new Types.ObjectId(runId),
            organization: new Types.ObjectId(organizationId),
            mode,
            status: "running",
            workerId: VOICE_WORKER_ID,
            executionToken,
            leaseExpiresAt: { $gt: now },
          },
          {
            $set: {
              heartbeatAt: now,
              leaseExpiresAt: new Date(
                now.getTime() + VOICE_LEASE_MS
              ),
            },
          },
          { session },
        );

        if (locked.matchedCount !== 1) {
          throw new VoiceLeaseLostError();
        }

        return await operation(session);
      },
      {
        readPreference: "primary",
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        maxCommitTimeMS: 10000,
      },
    );
  } finally {
    await session.endSession();
  }
}
