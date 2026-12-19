import type { Request, Response } from "express";
import { Types } from "mongoose";
import Campaign from "../models/Campaign";
import Contact from "../models/Contact";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";

export async function getOrganizationDashboard(req: Request, res: Response) {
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

    const [totalContacts, totalCampaigns, totals, recentCampaigns] =
      await Promise.all([
        Contact.countDocuments({ organization }),
        Campaign.countDocuments({ organization }),
        CampaignRunRecipient.aggregate([
          { $match: { organization } },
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
            },
          },
          {
            $group: {
              _id: null,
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
        ]),
        Campaign.find({ organization })
          .select("name status senderType sentCount deliveredCount failedCount createdAt")
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
      ]);

    const counts = totals[0] ?? {
      sent: 0, delivered: 0, read: 0, failed: 0,
    };

    const campaignIds = recentCampaigns.map((campaign) => campaign._id);

    const campaignStats = await CampaignRunRecipient.aggregate([
      {
        $match: {
          organization,
          campaign: { $in: campaignIds },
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
        },
      },
      {
        $group: {
          _id: "$campaign",
          sentCount: {
            $sum: {
              $cond: [
                { $in: ["$status", ["sent", "delivered", "read"]] },
                1, 0,
              ],
            },
          },
          deliveredCount: {
            $sum: {
              $cond: [
                { $in: ["$status", ["delivered", "read"]] },
                1, 0,
              ],
            },
          },
          failedCount: {
            $sum: {
              $cond: [{ $eq: ["$status", "failed"] }, 1, 0],
            },
          },
        },
      },
    ]);

    const statsByCampaign = new Map(
      campaignStats.map((item) => [String(item._id), item])
    );

    const recentCampaignsWithStats = recentCampaigns.map((campaign) => {
      const stats = statsByCampaign.get(String(campaign._id));

      return {
        ...campaign,
        sentCount: stats?.sentCount ?? 0,
        deliveredCount: stats?.deliveredCount ?? 0,
        failedCount: stats?.failedCount ?? 0,
      };
    });

    const days = req.query.days === "30" ? 30 : 7;
    const today = new Date();
    const start = new Date(Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() - days + 1
    ));

    const dailyEvents = await CampaignRunRecipient.aggregate([
      { $match: { organization } },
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
        },
      },
      {
        $project: {
          events: {
            $concatArrays: [
              {
                $cond: [
                  { $gte: ["$sentAt", start] },
                  [{ type: "sent", date: "$sentAt" }],
                  [],
                ],
              },
              {
                $cond: [
                  { $gte: ["$deliveredAt", start] },
                  [{ type: "delivered", date: "$deliveredAt" }],
                  [],
                ],
              },
              {
                $cond: [
                  { $gte: ["$readAt", start] },
                  [{ type: "read", date: "$readAt" }],
                  [],
                ],
              },
            ],
          },
        },
      },
      { $unwind: "$events" },
      {
        $group: {
          _id: {
            day: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$events.date",
                timezone: "UTC",
              },
            },
            type: "$events.type",
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const dailyMap = new Map<string, {
      date: string;
      sent: number;
      delivered: number;
      read: number;
      failed: number;
    }>();

    for (let i = 0; i < days; i++) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + i);
      const key = date.toISOString().slice(0, 10);
      dailyMap.set(key, {
        date: key, sent: 0, delivered: 0, read: 0, failed: 0,
      });
    }

    for (const item of dailyEvents) {
      const day = dailyMap.get(item._id.day);
      if (!day) continue;

      const type = item._id.type as "sent" | "delivered" | "read";
      day[type] = item.count;
    }

    const dailyPerformance = Array.from(dailyMap.values());

    return res.json({
      success: true,
      stats: {
        totalContacts,
        totalCampaigns,
        sent: counts.sent,
        delivered: counts.delivered,
        read: counts.read,
        failed: counts.failed,
      },
      recentCampaigns: recentCampaignsWithStats,
      dailyPerformance,
    });
  } catch (error) {
    console.error("[ORGANIZATION DASHBOARD ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load organization dashboard",
    });
  }
}
