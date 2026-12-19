import type { Request, Response } from "express";
import { Types } from "mongoose";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";

export async function getOrganizationCampaignReport(req: Request, res: Response) {
  try {
    const auth = req.authUser;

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

    const organization = new Types.ObjectId(auth.organizationId);
    const period = String(req.query.period ?? "30");

    let start: Date;
    let end = new Date();

    if (period === "custom") {
      const from = String(req.query.from ?? "");
      const to = String(req.query.to ?? "");

      if (
        !/^\\d{4}-\\d{2}-\\d{2}$/.test(from) ||
        !/^\\d{4}-\\d{2}-\\d{2}$/.test(to)
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid from and to dates are required",
        });
      }

      start = new Date(from + "T00:00:00.000Z");
      end = new Date(to + "T23:59:59.999Z");

      if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        start > end ||
        start.toISOString().slice(0, 10) !== from ||
        end.toISOString().slice(0, 10) !== to
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid date range",
        });
      }
    } else {
      if (!["7", "30"].includes(period)) {
        return res.status(400).json({
          success: false,
          message: "Invalid report period",
        });
      }

      const days = Number(period);
      const now = new Date();
      start = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - days + 1
      ));
    }

    const runs = await CampaignRun.find({
      organization,
      mode: "live",
      createdAt: { $gte: start, $lte: end },
    })
      .select("_id campaign")
      .lean();

    const runIds = runs.map((run) => run._id);

    const stats = await CampaignRunRecipient.aggregate([
      {
        $match: {
          organization,
          campaignRun: { $in: runIds },
        },
      },
      {
        $lookup: {
          from: CampaignRun.collection.name,
          localField: "campaignRun",
          foreignField: "_id",
          as: "run",
        },
      },
      { $unwind: "$run" },
      {
        $match: {
          "run.organization": organization,
          "run.mode": "live",
          "run.createdAt": { $gte: start, $lte: end },
          $expr: { $eq: ["$campaign", "$run.campaign"] },
        },
      },
      {
        $group: {
          _id: "$campaign",
          sent: {
            $sum: {
              $cond: [
                { $in: ["$status", ["sent", "delivered", "read"]] },
                1, 0,
              ],
            },
          },
          delivered: {
            $sum: {
              $cond: [
                { $in: ["$status", ["delivered", "read"]] },
                1, 0,
              ],
            },
          },
          read: {
            $sum: {
              $cond: [{ $eq: ["$status", "read"] }, 1, 0],
            },
          },
          failed: {
            $sum: {
              $cond: [{ $eq: ["$status", "failed"] }, 1, 0],
            },
          },
        },
      },
    ]);

    const campaignIds = [
      ...new Set(runs.map((run) => String(run.campaign))),
    ].map((id) => new Types.ObjectId(id));

    const campaigns = await Campaign.find({
      _id: { $in: campaignIds },
      organization,
    })
      .select("name status senderType createdAt")
      .lean();

    const campaignMap = new Map(
      campaigns.map((campaign) => [String(campaign._id), campaign])
    );

    const report = stats
      .map((item) => {
        const campaign = campaignMap.get(String(item._id));
        if (!campaign) return null;

        return {
          campaignId: String(campaign._id),
          name: campaign.name,
          status: campaign.status,
          senderType: campaign.senderType,
          sent: item.sent,
          delivered: item.delivered,
          read: item.read,
          failed: item.failed,
          deliveryRate: item.sent
            ? Number(((item.delivered / item.sent) * 100).toFixed(1))
            : 0,
          readRate: item.delivered
            ? Number(((item.read / item.delivered) * 100).toFixed(1))
            : 0,
        };
      })
      .filter((item) => item !== null)
      .sort((a, b) => b.sent - a.sent);

    return res.json({
      success: true,
      period,
      from: start.toISOString(),
      to: end.toISOString(),
      report,
    });
  } catch (error) {
    console.error("[ORGANIZATION CAMPAIGN REPORT ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load campaign report",
    });
  }
}
