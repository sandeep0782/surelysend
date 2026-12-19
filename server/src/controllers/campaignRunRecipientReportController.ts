import type { Request, Response } from "express";
import { Types } from "mongoose";

import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient, { type ICampaignRunRecipient } from "../models/CampaignRunRecipient";

const statuses = [
  "pending", "queued", "sending", "send_unknown", "sent",
  "delivered", "read", "failed", "skipped",
] as const;

export async function listCampaignRunRecipients(
  req: Request,
  res: Response,
) {
  try {
    const campaignId = String(req.params.id);
    const runId = String(req.params.runId);

    if (
      !Types.ObjectId.isValid(campaignId) ||
      !Types.ObjectId.isValid(runId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign or run ID",
      });
    }

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const status = String(req.query.status ?? "");
    const phone = String(req.query.phone ?? "").trim();

    if (
      !Number.isInteger(page) || page < 1 ||
      !Number.isInteger(limit) || limit < 1 || limit > 100 ||
      (status && !statuses.includes(status as typeof statuses[number])) ||
      (phone && !/^[0-9]{1,15}$/.test(phone))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid report filters",
      });
    }

    const campaign = await Campaign.findById(campaignId).lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found",
      });
    }

    const run = await CampaignRun.findOne({
      _id: runId,
      campaign: campaign._id,
      organization: campaign.organization,
    }).lean();

    if (!run) {
      return res.status(404).json({
        success: false,
        message: "Campaign run not found",
      });
    }

    const filter: Record<string, unknown> = {
      campaignRun: run._id,
      campaign: campaign._id,
      organization: campaign.organization,
      ...(status ? { status } : {}),
      ...(phone ? { phoneNumber: { $regex: phone } } : {}),
    };

    const [recipients, total] = await Promise.all([
      CampaignRunRecipient.find(filter)
        .select(
          "phoneNumber name status metaMessageId sentAt deliveredAt readAt failureReason createdAt"
        )
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      CampaignRunRecipient.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      campaignId,
      runId,
      recipients,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[RUN RECIPIENT REPORT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve run recipients",
    });
  }
}
