import type { Request, Response } from "express";
import mongoose from "mongoose";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";

export async function getCampaignReport(req: Request, res: Response) {
  try {
    const campaignId = req.params.id;

    if (
      typeof campaignId !== "string" ||
      !mongoose.isValidObjectId(campaignId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID",
      });
    }

    const campaign = await Campaign.findById(campaignId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found",
      });
    }

    const runs = await CampaignRun.find({
      campaign: campaign._id,
      organization: campaign.organization,
    })
      .sort({ createdAt: -1 })
      .lean();

    const reports = [];

    for (const run of runs) {
      const counts = await CampaignRunRecipient.aggregate<{
        _id: string;
        count: number;
      }>([
        {
          $match: {
            campaignRun: run._id,
            organization: campaign.organization,
          },
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]);

      const totals: Record<string, number> = {};

      for (const item of counts) {
        totals[item._id] = item.count;
      }

      reports.push({
        runId: run._id,
        mode: run.mode ?? "dry_run",
        status: run.status,
        createdAt: run.createdAt,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        totalRecipients: Object.values(totals).reduce(
          (sum, count) => sum + count,
          0,
        ),
        pending: totals.pending ?? 0,
        queued: totals.queued ?? 0,
        sendUnknown: totals.send_unknown ?? 0,
        sending: totals.sending ?? 0,
        simulated: totals.simulated ?? 0,
        sent: (totals.sent ?? 0) +
          (totals.delivered ?? 0) +
          (totals.read ?? 0),
        delivered: (totals.delivered ?? 0) +
          (totals.read ?? 0),
        read: totals.read ?? 0,
        failed: totals.failed ?? 0,
        skipped: totals.skipped ?? 0,
        progressPercent: run.totalRecipients > 0
          ? Math.round(
              (
                (totals.sent ?? 0) +
                (totals.delivered ?? 0) +
                (totals.read ?? 0) +
                (totals.failed ?? 0) +
                (totals.skipped ?? 0) +
                (totals.simulated ?? 0)
              ) / run.totalRecipients * 100
            )
          : 0,
      });
    }

    return res.json({
      success: true,
      campaignId: campaign._id,
      totalRuns: reports.length,
      runs: reports,
    });
  } catch (error) {
    console.error("[CAMPAIGN REPORT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate campaign report",
    });
  }
}
