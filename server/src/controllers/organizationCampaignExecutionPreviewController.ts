import type { Request, Response } from "express";
import { Types } from "mongoose";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";

export async function getOrganizationCampaignExecutionPreview(
  req: Request,
  res: Response,
) {
  const user = req.authUser;

  if (
    !user?.organizationId ||
    !["organization-admin", "campaign-manager", "viewer"].includes(user.role)
  ) {
    return res.status(403).json({
      success: false,
      message: "Organization access required.",
    });
  }

  const id = String(req.params.id);

  if (!Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid campaign ID.",
    });
  }

  try {
    const campaign = await Campaign.findOne({
      _id: id,
      organization: user.organizationId,
    }).select("_id senderType status totalRecipients").lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      organization: user.organizationId,
      status: { $in: ["queued", "running"] },
    });

    const isQr = campaign.senderType === "qr-session";
    const mode = isQr
      ? process.env.QR_CAMPAIGN_LIVE_ENABLED === "true" ? "live" : "dry_run"
      : process.env.CAMPAIGN_DRY_RUN === "false" ? "live" : "dry_run";

    const canStart =
      ["organization-admin", "campaign-manager"].includes(user.role) &&
      ["draft", "completed", "failed"].includes(campaign.status) &&
      !activeRun;

    return res.json({
      success: true,
      preview: {
        campaignId: String(campaign._id),
        senderType: campaign.senderType,
        status: campaign.status,
        totalRecipients: campaign.totalRecipients,
        mode,
        canStart,
        hasActiveRun: Boolean(activeRun),
      },
    });
  } catch (error) {
    console.error("[ORG CAMPAIGN EXECUTION PREVIEW ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load execution preview.",
    });
  }
}
