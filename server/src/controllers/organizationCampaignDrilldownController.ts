import type { Request, Response } from "express";
import { Types } from "mongoose";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";

export async function getOrganizationCampaignDrilldown(
  req: Request,
  res: Response
) {
  try {
    const auth = req.authUser;
    const campaignId = req.params.campaignId;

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

    if (typeof campaignId !== "string" || !Types.ObjectId.isValid(campaignId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID",
      });
    }

    const organization = new Types.ObjectId(auth.organizationId);

    const campaign = await Campaign.findOne({
      _id: new Types.ObjectId(campaignId),
      organization,
    })
      .select("name status senderType createdAt")
      .lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found",
      });
    }

    const runs = await CampaignRun.find({
      campaign: campaign._id,
      organization,
      mode: "live",
    })
      .sort({ createdAt: -1 })
      .select("_id status createdAt startedAt completedAt totalRecipients")
      .lean();

    const runIds = runs.map((run) => run._id);

    const stats = await CampaignRunRecipient.aggregate([
      {
        $match: {
          organization,
          campaign: campaign._id,
          campaignRun: { $in: runIds },
        },
      },
      {
        $group: {
          _id: {
            run: "$campaignRun",
            status: "$status",
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const statsByRun = new Map<string, Record<string, number>>();

    for (const item of stats) {
      const runId = String(item._id.run);
      const counts = statsByRun.get(runId) ?? {};
      counts[String(item._id.status)] = item.count;
      statsByRun.set(runId, counts);
    }

    const report = runs.map((run) => {
      const counts = statsByRun.get(String(run._id)) ?? {};

      const sent =
        (counts.sent ?? 0) +
        (counts.delivered ?? 0) +
        (counts.read ?? 0);

      const delivered = (counts.delivered ?? 0) + (counts.read ?? 0);
      const read = counts.read ?? 0;

      return {
        runId: String(run._id),
        status: run.status,
        createdAt: run.createdAt,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        totalRecipients: run.totalRecipients,
        pending: counts.pending ?? 0,
        queued: counts.queued ?? 0,
        sending: counts.sending ?? 0,
        sendUnknown: counts.send_unknown ?? 0,
        sent,
        delivered,
        read,
        failed: counts.failed ?? 0,
        skipped: counts.skipped ?? 0,
        deliveryRate: sent
          ? Number(((delivered / sent) * 100).toFixed(1))
          : 0,
        readRate: delivered
          ? Number(((read / delivered) * 100).toFixed(1))
          : 0,
      };
    });

    return res.json({
      success: true,
      campaign: {
        id: String(campaign._id),
        name: campaign.name,
        status: campaign.status,
        senderType: campaign.senderType,
      },
      totalRuns: report.length,
      runs: report,
    });
  } catch (error) {
    console.error("[ORGANIZATION CAMPAIGN DRILLDOWN ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load campaign drill-down report",
    });
  }
}
