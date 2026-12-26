import {
  reconcileTelephoneCampaignCalls,
} from "./telephony/voiceCampaignCallReconciliation.js";

import mongoose, { Types } from "mongoose";
import {
  controlLiveVoiceCampaign,
} from "./voiceCampaignLiveControlService.js";

import VoiceCampaign from "../models/VoiceCampaign.js";
import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";

import { Organization } from "../models/Organization.js";
import { VoiceAgent } from "../models/VoiceAgent.js";

import {
  VoiceCampaignExecutionError,
} from "./voiceCampaignExecutionService.js";

export type VoiceCampaignControlAction =
  | "pause"
  | "resume"
  | "cancel";

export async function controlVoiceCampaign({
  organization,
  campaignId,
  actorId,
  action,
  allowLive = false,
}: {
  organization: Types.ObjectId;
  campaignId: string;
  actorId: string;
  action: VoiceCampaignControlAction;
  allowLive?: boolean;
}) {
  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(async () => {
      const now = new Date();

      const allowedStatuses =
        action === "pause"
          ? ["running"]
          : action === "resume"
            ? ["paused"]
            : ["running", "paused"];

      const campaign = await VoiceCampaign.findOne({
        _id: campaignId,
        organization,
        executionMode: {
          $in: ["dry_run", "telephone_simulation", "telephone_live"],
        },
        status: { $in: allowedStatuses },
      }).session(session);

      if (!campaign) {
        throw new VoiceCampaignExecutionError(
          409,
          "Campaign is unavailable for this action."
        );
      }

      if (campaign.executionMode === "telephone_live") {
        if (!allowLive) {
          throw new VoiceCampaignExecutionError(
            403, "Super Admin access required."
          );
        }

        return controlLiveVoiceCampaign({
          organization,
          campaignId,
          actorId,
          action,
          session,
        });
      }

      if (action === "resume") {
        const activeOrganization =
          await Organization.exists({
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
            400,
            "Organization and voice agent must be active."
          );
        }
      }

      const runStatuses =
        action === "resume"
          ? ["paused"]
          : action === "pause"
            ? ["queued", "running"]
            : ["queued", "running", "paused"];

      const runs = await VoiceCampaignRun.find({
        organization,
        campaign: campaign._id,
        mode: campaign.executionMode,
        status: { $in: runStatuses },
      }).limit(2).session(session);

      if (runs.length !== 1) {
        throw new VoiceCampaignExecutionError(
          409,
          "Campaign execution state is inconsistent."
        );
      }

      const run = runs[0];

      const runStatus =
        action === "pause"
          ? "paused"
          : action === "resume"
            ? "queued"
            : "cancelled";

      const campaignStatus =
        action === "pause"
          ? "paused"
          : action === "resume"
            ? "running"
            : "cancelled";

      const runChanges: Record<string, unknown> = {
        status: runStatus,
        workerId: "",
        executionToken: "",
        heartbeatAt: null,
        leaseExpiresAt: null,
        completedAt: null,
      };

      if (action === "pause") {
        runChanges.pausedAt = now;
      }

      if (action === "resume") {
        runChanges.resumedAt = now;
        runChanges.lastError = "";
      }

      if (action === "cancel") {
        runChanges.cancelledAt = now;
        runChanges.completedAt = now;
        runChanges.nextExecutionAt = null;
        runChanges.deferredAt = null;
        runChanges.deferralReason = "";
        runChanges.lastError = "";
      }

      // Revoke worker ownership before modifying recipients.

      const locked = await VoiceCampaignRun.updateOne(
        {
          _id: run._id,
          organization,
          campaign: campaign._id,
          mode: campaign.executionMode,
          status: run.status,
        },
        {
          $set: runChanges,
          ...(action === "pause"
            ? { $inc: { pauseCount: 1 } }
            : {}),
        },
        { session, runValidators: true }
      );

      if (locked.matchedCount !== 1) {
        throw new VoiceCampaignExecutionError(
          409,
          "Run state changed. Refresh and retry."
        );
      }

      const recipientFilter = {
        organization,
        campaign: campaign._id,
        run: run._id,
        mode: campaign.executionMode,
      };

      if (action === "pause") {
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
          },
          { session }
        );
      }

      if (
        action === "cancel" &&
        campaign.executionMode === "telephone_simulation"
      ) {
        await reconcileTelephoneCampaignCalls({
          organizationId: organization.toString(),
          campaignId: campaign._id.toString(),
          runId: run._id.toString(),
          terminalStatus: "cancelled",
          reason: "Campaign cancelled by user.",
          session,
        });
      }

      if (action === "cancel") {
        await VoiceCampaignRunRecipient.updateMany(
          {
            ...recipientFilter,
            status: { $in: ["pending", "processing"] },
          },
          {
            $set: {
              status: "cancelled",
              outcome: "not-tested",
              nextAttemptAt: null,
              completedAt: now,
              workerId: "",
              executionToken: "",
              processingLeaseExpiresAt: null,
              skipReason: "Campaign cancelled by user.",
              errorMessage: "",
            },
          },
          { session }
        );
      }

      const countStatus = (status: string) =>
        VoiceCampaignRunRecipient.countDocuments({
          ...recipientFilter,
          status,
        }).session(session);

      const totalRecipients =
        await VoiceCampaignRunRecipient.countDocuments(
          recipientFilter
        ).session(session);

      const simulatedCount = await countStatus("simulated");
      const skippedCount = await countStatus("skipped");
      const failedCount = await countStatus("failed");
      const cancelledCount = await countStatus("cancelled");

      if (totalRecipients !== run.totalRecipients) {
        throw new Error("Recipient snapshot count mismatch.");
      }

      await VoiceCampaignRun.updateOne(
        {
          _id: run._id,
          organization,
          status: runStatus,
        },
        {
          $set: {
            eligibleCount: simulatedCount,
            simulatedCount,
            skippedCount,
            failedCount,
            cancelledCount,
          },
        },
        { session }
      );

      const updated = await VoiceCampaign.updateOne(
        {
          _id: campaign._id,
          organization,
          status: campaign.status,
        },
        {
          $set: {
            status: campaignStatus,
            updatedBy: actorId,
            completedAt:
              action === "cancel" ? now : null,
          },
        },
        { session, runValidators: true }
      );

      if (updated.matchedCount !== 1) {
        throw new VoiceCampaignExecutionError(
          409,
          "Campaign state changed. Refresh and retry."
        );
      }

      return {
        campaignId,
        runId: run._id,
        runNumber: run.runNumber,
        action,
        campaignStatus,
        runStatus,
        totalRecipients,
        simulatedCount,
        skippedCount,
        failedCount,
        cancelledCount,
        liveCallingEnabled: false,
      };
    }, {
      readPreference: "primary",
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      maxCommitTimeMS: 10000,
    });
  } finally {
    await session.endSession();
  }
}
