import type {
  VoiceExecutionMode,
} from "./voiceCampaignLeaseService.js";

import mongoose, { Types } from "mongoose";
import {
  authorizePlivoCampaignContacts,
} from "./telephony/plivoCampaignAuthorization.js";

import { Organization } from "../models/Organization.js";
import { VoiceAgent } from "../models/VoiceAgent.js";

import VoiceCampaign from "../models/VoiceCampaign.js";
import VoiceCampaignRecipient from "../models/VoiceCampaignRecipient.js";
import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";

export class VoiceCampaignExecutionError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "VoiceCampaignExecutionError";
  }
}

export async function queueVoiceCampaignExecution({
  organization,
  campaignId,
  actorId,
  action,
  mode = "dry_run",
}: {
  organization: Types.ObjectId;
  campaignId: string;
  actorId: string;
  action: "start" | "retrigger" | "scheduled";
  mode?: VoiceExecutionMode;
}) {
  if (
    mode !== "dry_run" &&
    mode !== "telephone_simulation" &&
    mode !== "telephone_live"
  ) {
    throw new VoiceCampaignExecutionError(
      400,
      "Invalid campaign execution mode.",
    );
  }

  if (
    mode === "telephone_simulation" &&
    process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED !== "true"
  ) {
    throw new VoiceCampaignExecutionError(
      403,
      "Telephone campaign simulation is disabled.",
    );
  }

  if (mode === "telephone_live") {
    if (
      process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED !== "true" ||
      process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED !== "true"
    ) {
      throw new VoiceCampaignExecutionError(
        403, "Live voice campaigns are disabled."
      );
    }

  }

  const allowedStatuses =
    action === "retrigger"
      ? ["completed", "failed", "cancelled"]
      : action === "scheduled"
        ? ["scheduled"]
        : ["draft"];

  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(async () => {
      const activeOrganization = await Organization.exists({
        _id: organization,
        status: "active",
      }).session(session);

      if (!activeOrganization) {
        throw new VoiceCampaignExecutionError(
          403,
          "Organization is inactive.",
        );
      }

    const campaign = await VoiceCampaign.findOne({
      _id: campaignId,
      organization,
      executionMode: mode,
      status: { $in: allowedStatuses },
    }).session(session).lean();

    if (!campaign) {
      throw new VoiceCampaignExecutionError(409, "Campaign is unavailable for this execution action.");
    }


    if (action === "scheduled") {
      if (
        !campaign.scheduledAt ||
        new Date(campaign.scheduledAt).getTime() > Date.now()
      ) {
        throw new VoiceCampaignExecutionError(
          409,
          "Campaign is not due yet.",
        );
      }

      const istTime = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date());

      if (
        istTime < campaign.callingWindowStart ||
        istTime >= campaign.callingWindowEnd
      ) {
        throw new VoiceCampaignExecutionError(
          409,
          "Outside campaign calling window.",
        );
      }
    }

    const agent = await VoiceAgent.exists({
      _id: campaign.voiceAgent,
      organization,
      isActive: true,
    }).session(session);

    if (!agent) {
      throw new VoiceCampaignExecutionError(400, "Activate the selected voice agent before starting.");
    }

    const recipientCount =
      await VoiceCampaignRecipient.countDocuments({
        organization,
        campaign: campaignId,
      }).session(session);

    if (recipientCount === 0) {
      throw new VoiceCampaignExecutionError(400, "Add campaign recipients before starting.");
    }

    if (recipientCount > 10000) {
      throw new VoiceCampaignExecutionError(400, "Voice campaigns currently support up to 10,000 recipients.");
    }

    const existingRun = await VoiceCampaignRun.exists({
      organization,
      campaign: campaignId,
      status: { $in: ["queued", "running", "paused"] },
    }).session(session);

    if (existingRun) {
      throw new VoiceCampaignExecutionError(409, "Campaign execution is already in progress.");
    }

    const locked = await VoiceCampaign.findOneAndUpdate(
      {
        _id: campaignId,
        organization,
        status: { $in: allowedStatuses },
        executionMode: mode,
        updatedAt: campaign.updatedAt,
      },
      {
        $set: {
          status: "running",
          startedAt: new Date(),
          completedAt: null,
          updatedBy: actorId,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
        session,
      },
    );

    if (!locked) {
      throw new VoiceCampaignExecutionError(409, "Campaign changed or has already started.");
    }


    const recipients = await VoiceCampaignRecipient.find({
      organization,
      campaign: campaignId,
    })
      .select("_id contact name phoneNumber")
      .sort({ _id: 1 })
      .limit(10001).session(session)
      .lean();

    if (recipients.length === 0 || recipients.length > 10000) {
      throw new Error("Invalid recipient snapshot size.");
    }

    if (mode === "telephone_live") {
      if (
        recipients.length < 1 ||
        recipients.length > 10000 ||
        campaign.maxAttempts !== 1 ||
        !Number.isInteger(campaign.dailyCallLimit) ||
        campaign.dailyCallLimit < 1 ||
        campaign.dailyCallLimit > 1000 ||
        campaign.maxCallDurationSeconds < 30 ||
        campaign.maxCallDurationSeconds > 60
      ) {
        throw new VoiceCampaignExecutionError(
          400,
          "Live campaigns require eligible recipients, one attempt per execution, a valid daily limit and a 30–60 second call."
        );
      }

      try {
        await authorizePlivoCampaignContacts({
          organizationId: String(organization),
          contacts: recipients.map(recipient => ({
            contactId: String(recipient.contact),
            snapshotPhoneNumber: recipient.phoneNumber,
          })),
          session,
        });
      } catch (error) {
        throw new VoiceCampaignExecutionError(
          400,
          error instanceof Error
            ? error.message
            : "Live pilot authorization failed."
        );
      }
    }

    const previousRun = await VoiceCampaignRun.findOne({
      organization,
      campaign: campaignId,
    })
      .sort({ runNumber: -1 })
      .select("runNumber").session(session)
      .lean();

    const runNumber = (previousRun?.runNumber || 0) + 1;

    const runId = new Types.ObjectId();

    const snapshots = recipients.map(recipient => ({
      organization,
      campaign: campaignId,
      run: runId,
      recipient: recipient._id,
      contact: recipient.contact,
      name: recipient.name || "",
      phoneNumber: recipient.phoneNumber,
      mode,
      provider: "gemini",
      status: "pending",
      outcome: "pending",
      attempts: 0,
      durationSeconds: 0,
    }));

    // Prepare all recipient snapshots before publishing
    // the queued run to the worker.

    await VoiceCampaignRunRecipient.insertMany(
      snapshots,
      { ordered: true, session },
    );

    const [run] = await VoiceCampaignRun.create([{
      _id: runId,
      organization,
      campaign: campaignId,
      runNumber,
      mode,
      status: "queued",
      totalRecipients: recipients.length,
      eligibleCount: 0,
      simulatedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      triggeredBy: actorId,
    }], { session });

    return {
      campaignId,
      runId: run._id,
      runNumber,
      mode,
      status: "queued" as const,
      totalRecipients: recipients.length,
      liveCallingEnabled: mode === "telephone_live",
    };

    }, {
      readPreference: "primary",
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      maxCommitTimeMS: 10000,
    });

  } catch (error) {
    if (error instanceof VoiceCampaignExecutionError) {
      throw error;
    }

    console.error("[VOICE CAMPAIGN] Transaction failed", {
      campaignId,
      error: error instanceof Error
        ? error.name
        : "Unknown error",
    });

    throw new VoiceCampaignExecutionError(
      500,
      "Unable to start voice campaign. Refresh before retrying.",
    );
  } finally {
    await session.endSession();
  }
}
