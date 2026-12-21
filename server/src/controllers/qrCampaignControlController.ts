import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import Campaign from "../models/Campaign";
import type { CampaignStatus } from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";

export async function controlQrCampaign(req: Request, res: Response) {
  const id = String(req.params.id);
  const action = String(req.params.action);
  const authUser = req.authUser;

  if (!authUser) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  if (
    authUser.role !== "super-admin" &&
    (
      !authUser.organizationId ||
      !["organization-admin", "campaign-manager"].includes(authUser.role)
    )
  ) {
    return res.status(403).json({
      success: false,
      message: "Campaign control permission required.",
    });
  }

  const organizationScope =
    authUser.role === "super-admin"
      ? {}
      : { organization: authUser.organizationId };

  if (!Types.ObjectId.isValid(id) ||
      !["pause", "resume", "stop"].includes(action)) {
    return res.status(400).json({
      success: false, message: "Invalid campaign or action."
    });
  }

  try {
    const result = await mongoose.connection.transaction(async (session) => {
      const campaign = await Campaign.findOne({
        _id: id, senderType: "qr-session", ...organizationScope
      }).session(session);

      if (!campaign) throw new Error("NOT_FOUND");

      const run = await CampaignRun.findOne({
        campaign: campaign._id,
        organization: campaign.organization,
        mode: "live"
      }).sort({ runNumber: -1 }).session(session);

      if (!run) throw new Error("NO_LIVE_RUN");

      const allowedStatuses: CampaignStatus[] =
        action === "resume" ? ["paused"] :
        action === "stop" ? ["running", "paused"] :
        ["running"];

      if (!allowedStatuses.includes(campaign.status) ||
          !["queued", "running"].includes(run.status)) {
        throw new Error("INVALID_STATE");
      }

      const activelySending = await CampaignRunRecipient.exists({
        campaignRun: run._id,
        status: "sending"
      }).session(session);

      if (activelySending) {
        throw new Error("IN_FLIGHT");
      }

      const unknownOutcome = await CampaignRunRecipient.exists({
        campaignRun: run._id,
        status: "send_unknown"
      }).session(session);

      // A quarantined send_unknown recipient must never be retried,
      // but must not block resuming other pending recipients.
      if (run.qrProcessingRecipient) {
        throw new Error("IN_FLIGHT");
      }

      const nextStatus =
        action === "pause" ? "paused" :
        action === "resume" ? "running" : "cancelled";

      const updated = await Campaign.updateOne(
        {
          _id: campaign._id,
          organization: campaign.organization,
          status: { $in: allowedStatuses },
        },
        {
          $set: {
            status: nextStatus,
            ...(action === "stop"
              ? { completedAt: new Date() } : {})
          }
        },
        { session }
      );

      if (!updated.modifiedCount) throw new Error("STATE_CHANGED");

      if (action === "stop") {
        const stopped = await CampaignRun.updateOne(
          {
            _id: run._id,
            status: { $in: ["queued", "running"] },
          },
          {
            $set: {
              status: "cancelled",
              completedAt: new Date(),
              nextSendAt: null,
              qrProcessingRecipient: null,
              qrProcessingStartedAt: null
            }
          },
          { session }
        );
        if (!stopped.modifiedCount) throw new Error("STATE_CHANGED");
      }

      return { campaignId: id, runId: String(run._id), status: nextStatus };
    });

    return res.json({ success: true, ...result });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const messages: Record<string, string> = {
      NOT_FOUND: "QR campaign not found.",
      NO_LIVE_RUN: "No live QR run found.",
      INVALID_STATE: "Campaign cannot perform this action.",
      IN_FLIGHT: "A message is being processed. Wait for its outcome and try again.",
      MANUAL_REVIEW: "A sending outcome needs manual review before changing the campaign.",
      STATE_CHANGED: "Campaign state changed. Refresh and try again."
    };

    if (messages[code]) {
      return res.status(code === "NOT_FOUND" ? 404 : 409).json({
        success: false, message: messages[code]
      });
    }

    console.error("[QR CAMPAIGN CONTROL ERROR]", error);
    return res.status(500).json({
      success: false, message: "Unable to update campaign."
    });
  }
}
