import { randomUUID } from "node:crypto";
import { hostname } from "node:os";
import { Types } from "mongoose";

import VoiceCampaignRun from "../models/VoiceCampaignRun.js";

export const VOICE_WORKER_ID =
  hostname() + ":" + process.pid + ":" + randomUUID();

export type VoiceExecutionMode =
  | "dry_run"
  | "telephone_simulation"
  | "telephone_live";

export const VOICE_LEASE_MS = 120_000;
export const VOICE_HEARTBEAT_MS = 15_000;
export const VOICE_MAX_RECOVERIES = 3;

export class VoiceLeaseLostError extends Error {
  constructor() {
    super("Voice campaign execution lease lost.");
    this.name = "VoiceLeaseLostError";
  }
}

export async function claimVoiceRun(
  runId: string,
  organizationId: string,
  mode: VoiceExecutionMode = "dry_run",
) {
  const now = new Date();
  const executionToken = randomUUID();

  return VoiceCampaignRun.findOneAndUpdate(
    {
      _id: new Types.ObjectId(runId),
      organization: new Types.ObjectId(organizationId),
      mode,
      status: "queued",
      $or: [
        { nextExecutionAt: null },
        { nextExecutionAt: { $lte: now } },
      ],
    },
    {
      $set: {
        status: "running",
        nextExecutionAt: null,
        deferredAt: null,
        deferralReason: "",
        workerId: VOICE_WORKER_ID,
        executionToken,
        heartbeatAt: now,
        leaseExpiresAt: new Date(
          now.getTime() + VOICE_LEASE_MS
        ),
        lastError: "",
      },
    },
    {
      returnDocument: "after",
    },
  );
}

export async function renewVoiceRunLease(
  runId: string,
  organizationId: string,
  executionToken: string,
  mode: VoiceExecutionMode = "dry_run",
): Promise<boolean> {
  const now = new Date();

  const result = await VoiceCampaignRun.updateOne(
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
  );

  return result.matchedCount === 1;
}

export async function assertVoiceRunOwnership(
  runId: string,
  organizationId: string,
  executionToken: string,
  mode: VoiceExecutionMode = "dry_run",
): Promise<void> {
  const owned = await VoiceCampaignRun.exists({
    _id: new Types.ObjectId(runId),
    organization: new Types.ObjectId(organizationId),
    mode,
    status: "running",
    workerId: VOICE_WORKER_ID,
    executionToken,
    leaseExpiresAt: { $gt: new Date() },
  });

  if (!owned) {
    throw new VoiceLeaseLostError();
  }
}
