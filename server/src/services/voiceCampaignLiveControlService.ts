import type { ClientSession, Types } from "mongoose";

import VoiceCampaign from "../models/VoiceCampaign.js";
import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";
import VoiceCall from "../models/VoiceCall.js";

import { Organization } from "../models/Organization.js";
import { VoiceAgent } from "../models/VoiceAgent.js";

import {
  VoiceCampaignExecutionError,
} from "./voiceCampaignExecutionService.js";

export async function controlLiveVoiceCampaign(input: {
  organization: Types.ObjectId;
  campaignId: string;
  actorId: string;
  action: "pause" | "resume" | "cancel";
  session: ClientSession;
}) {
  const {
    organization, campaignId, actorId, action, session,
  } = input;

  const now = new Date();

  const campaign = await VoiceCampaign.findOne({
    _id: campaignId,
    organization,
    executionMode: "telephone_live",
    status: {
      $in: action === "resume"
        ? ["paused"]
        : action === "pause"
          ? ["running"]
          : ["running", "paused"],
    },
  }).session(session);

  if (!campaign) {
    throw new VoiceCampaignExecutionError(
      409, "Live campaign unavailable for this action."
    );
  }

  const runs = await VoiceCampaignRun.find({
    organization,
    campaign: campaign._id,
    mode: "telephone_live",
    status: {
      $in: action === "resume"
        ? ["paused"]
        : action === "pause"
          ? ["queued", "running"]
          : ["queued", "running", "paused"],
    },
  }).limit(2).session(session);

  if (runs.length !== 1) {
    throw new VoiceCampaignExecutionError(
      409, "Live campaign execution state is inconsistent."
    );
  }

  const run = runs[0];

  const runFilter = {
    _id: run._id,
    organization,
    mode: "telephone_live",
    status: run.status,
  };

  const recipientFilter = {
    organization,
    campaign: campaign._id,
    run: run._id,
    mode: "telephone_live",
  };

  const base = {
    campaignId,
    runId: run._id,
    runNumber: run.runNumber,
    action,
    totalRecipients: run.totalRecipients,
    completedCount: run.completedCount || 0,
    actualCallCount: run.actualCallCount || 0,
    simulatedCount: 0,
    skippedCount: run.skippedCount || 0,
    failedCount: run.failedCount || 0,
    cancelledCount: run.cancelledCount || 0,
    liveCallingEnabled: true,
  };

  if (run.status === "running" && action !== "resume") {
    if (
      run.controlRequest === "cancel" &&
      action === "pause"
    ) {
      throw new VoiceCampaignExecutionError(
        409, "Cancellation has already been requested."
      );
    }

    // Prevent new dispatch reservations, while allowing
    // an existing provider submission to reach terminal status.
    await VoiceCampaignRun.updateOne(runFilter, {
      $set: { controlRequest: action },
    }, { session, runValidators: true });

    await VoiceCampaign.updateOne({
      _id: campaign._id,
      organization,
      status: campaign.status,
    }, {
      $set: { updatedBy: actorId },
    }, { session });

    return {
      ...base,
      campaignStatus: "running",
      runStatus: "running",
      controlPending: true,
    };
  }

  const active = await VoiceCall.exists({
    organization,
    run: run._id,
    telephonyProvider: "plivo",
    simulated: false,
    status: {
      $in: ["queued", "initiated", "ringing", "in-progress"],
    },
  }).session(session);

  const processing = await VoiceCampaignRunRecipient.exists({
    ...recipientFilter,
    status: "processing",
  }).session(session);

  if (active || processing) {
    throw new VoiceCampaignExecutionError(
      409, "An existing call requires reconciliation."
    );
  }

  if (action === "resume") {
    if (
      process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED !== "true" ||
      process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED !== "true" ||
      process.env.VOICE_CAMPAIGN_WORKER_ENABLED !== "true"
    ) {
      throw new VoiceCampaignExecutionError(
        403, "Live campaign execution is disabled."
      );
    }

    const activeOrganization = await Organization.exists({
      _id: organization,
      status: "active",
    }).session(session);

    const activeAgent = await VoiceAgent.exists({
      _id: campaign.voiceAgent,
      organization,
      isActive: true,
    }).session(session);

    if (!activeOrganization || !activeAgent) {
      throw new VoiceCampaignExecutionError(
        400, "Organization and voice agent must be active."
      );
    }
  }

  const runStatus = action === "pause"
    ? "paused" : action === "resume"
      ? "queued" : "cancelled";

  const campaignStatus = action === "pause"
    ? "paused" : action === "resume"
      ? "running" : "cancelled";

  const changes: Record<string, unknown> = {
    status: runStatus,
    controlRequest: "",
    workerId: "",
    executionToken: "",
    heartbeatAt: null,
    leaseExpiresAt: null,
    lastError: "",
  };

  if (action === "pause") {
    changes.pausedAt = now;
  }

  if (action === "resume") {
    changes.resumedAt = now;
  }

  let cancelledCount = run.cancelledCount || 0;

  if (action === "cancel") {
    await VoiceCampaignRunRecipient.updateMany({
      ...recipientFilter,
      status: "pending",
    }, {
      $set: {
        status: "cancelled",
        outcome: "not-tested",
        completedAt: now,
        nextAttemptAt: null,
        skipReason: "Campaign cancelled by user.",
      },
    }, { session });

    cancelledCount = await VoiceCampaignRunRecipient.countDocuments({
      ...recipientFilter,
      status: "cancelled",
    }).session(session);

    Object.assign(changes, {
      cancelledCount,
      cancelledAt: now,
      completedAt: now,
      nextExecutionAt: null,
      deferredAt: null,
      deferralReason: "",
    });
  }

  const updated = await VoiceCampaignRun.updateOne(
    runFilter,
    {
      $set: changes,
      ...(action === "pause"
        ? { $inc: { pauseCount: 1 } }
        : {}),
    },
    { session, runValidators: true }
  );

  if (updated.matchedCount !== 1) {
    throw new VoiceCampaignExecutionError(
      409, "Run changed. Refresh and retry."
    );
  }

  await VoiceCampaign.updateOne({
    _id: campaign._id,
    organization,
    status: campaign.status,
  }, {
    $set: {
      status: campaignStatus,
      updatedBy: actorId,
      completedAt: action === "cancel" ? now : null,
    },
  }, { session, runValidators: true });

  return {
    ...base,
    cancelledCount,
    campaignStatus,
    runStatus,
    controlPending: false,
  };
}
