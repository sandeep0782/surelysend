import type { Request, Response } from "express";
import { Types } from "mongoose";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient, { type RunRecipientStatus } from "../models/CampaignRunRecipient";

const allowedStatuses = [
  "pending", "queued", "sending", "send_unknown",
  "sent", "delivered", "read", "failed", "skipped",
];

export async function getOrganizationRunRecipients(
  req: Request,
  res: Response
) {
  try {
    const auth = req.authUser;
    const { campaignId, runId } = req.params;

    if (
      !auth ||
      !["organization-admin", "campaign-manager", "viewer"].includes(auth.role) ||
      !auth.organizationId ||
      !Types.ObjectId.isValid(auth.organizationId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    if (
      typeof campaignId !== "string" ||
      typeof runId !== "string" ||
      !Types.ObjectId.isValid(campaignId) ||
      !Types.ObjectId.isValid(runId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign or run ID",
      });
    }

    const organization = new Types.ObjectId(auth.organizationId);
    const campaignObjectId = new Types.ObjectId(campaignId);
    const runObjectId = new Types.ObjectId(runId);

    const campaign = await Campaign.findOne({
      _id: campaignObjectId,
      organization,
    }).select("_id name").lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found",
      });
    }

    const run = await CampaignRun.findOne({
      _id: runObjectId,
      campaign: campaignObjectId,
      organization,
      mode: "live",
    }).select("_id status createdAt").lean();

    if (!run) {
      return res.status(404).json({
        success: false,
        message: "Live campaign run not found",
      });
    }

    const status = typeof req.query.status === "string"
      ? req.query.status
      : "all";

    if (status !== "all" && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid recipient status",
      });
    }

    const pageValue = Number(req.query.page ?? 1);
    const limitValue = Number(req.query.limit ?? 25);

    if (
      !Number.isSafeInteger(pageValue) ||
      pageValue < 1 ||
      !Number.isSafeInteger(limitValue) ||
      limitValue < 1 ||
      limitValue > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters",
      });
    }

    const page = pageValue;
    const limit = limitValue;

    const filter = {
      organization,
      campaign: campaignObjectId,
      campaignRun: runObjectId,
      ...(status !== "all" ? { status: status as RunRecipientStatus } : {}),
    };

    const total = await CampaignRunRecipient.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    if (page > Math.max(totalPages, 1)) {
      return res.status(400).json({
        success: false,
        message: "Page exceeds available results",
      });
    }

    const recipients = await CampaignRunRecipient.find(filter)
      .select(
        "phoneNumber name status sentAt deliveredAt readAt failureReason createdAt"
      )
      .sort({ createdAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return res.json({
      success: true,
      campaign: {
        id: String(campaign._id),
        name: campaign.name,
      },
      run: {
        id: String(run._id),
        status: run.status,
        createdAt: run.createdAt,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      recipients: recipients.map((item) => ({
        id: String(item._id),
        name: item.name,
        phoneNumber: item.phoneNumber,
        status: item.status,
        sentAt: item.sentAt,
        deliveredAt: item.deliveredAt,
        readAt: item.readAt,
        failureReason: item.failureReason,
        createdAt: item.createdAt,
      })),
    });
  } catch (error) {
    console.error("[ORGANIZATION RUN RECIPIENT REPORT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load recipient report",
    });
  }
}
