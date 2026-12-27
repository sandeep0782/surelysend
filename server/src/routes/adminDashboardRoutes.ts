import { Router } from "express";
import mongoose from "mongoose";
import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware.js";

import "../models/CustomerIdentity.js";
import "../models/ContactGroup.js";
import "../models/EmailCampaignModels.js";
import "../models/EmailMarketingStrategy.js";

const router = Router();

router.use(authenticateUser, requireSuperAdmin);

async function count(name: string, filter: Record<string, any> = {}) {
  const model = mongoose.models[name];
  return model ? model.countDocuments(filter) : null;
}

async function campaignSummary(name: string, channel: string) {
  const model = mongoose.models[name];

  if (!model) {
    return { channel, total: null, active: null, recent: [] };
  }

  const [total, active, recent] = await Promise.all([
    model.countDocuments(),
    model.countDocuments({
      status: { $in: ["running", "scheduled", "active"] },
    }),
    model.find()
      .select("name organization status createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    channel, total, active,
    recent: recent.map((item: any) => ({
      id: String(item._id),
      name: item.name,
      organization: String(item.organization || ""),
      status: item.status,
      createdAt: item.createdAt,
      channel,
    })),
  };
}

async function deliverySummary(
  recipientModel: string,
  runModel: string,
  channel: string
) {
  const recipient = mongoose.models[recipientModel];
  const run = mongoose.models[runModel];

  if (!recipient || !run) {
    return { channel, sent: null, delivered: null, failed: null };
  }

  const [result] = await recipient.aggregate([
    {
      $lookup: {
        from: run.collection.name,
        localField: "campaignRun",
        foreignField: "_id",
        as: "run",
      },
    },
    { $unwind: "$run" },
    { $match: { "run.mode": "live" } },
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
        failed: {
          $sum: {
            $cond: [{ $eq: ["$status", "failed"] }, 1, 0],
          },
        },
      },
    },
  ]);

  return {
    channel,
    sent: result?.sent ?? 0,
    delivered: result?.delivered ?? 0,
    failed: result?.failed ?? 0,
  };
}

router.get("/", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");

  try {
    const [
      organizations, users, contacts, groups,
      automation, activeAutomation,
      whatsapp, email, voice, whatsappDelivery,
    ] = await Promise.all([
      count("Organization"),
      count("User"),
      count("CustomerIdentity"),
      count("ContactGroup", { status: "active" }),
      count("EmailMarketingStrategy"),
      count("EmailMarketingStrategy", { status: "active" }),
      campaignSummary("Campaign", "WhatsApp"),
      campaignSummary("EmailCampaign", "Email"),
      campaignSummary("VoiceCampaign", "Voice AI"),
      deliverySummary(
        "CampaignRunRecipient",
        "CampaignRun",
        "WhatsApp"
      ),
    ]);

    const channels = [whatsapp, email, voice];

    const recent = channels.flatMap(item => item.recent)
      .sort((a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
      )
      .slice(0, 10);

    const organizationModel = mongoose.models.Organization;
    const organizationRows = organizationModel
      ? await organizationModel.find()
          .select("name").lean()
      : [];

    const names = new Map(
      organizationRows.map((item: any) =>
        [String(item._id), item.name]
      )
    );

    res.json({
      success: true,
      data: {
        organizations,
        users,
        contacts,
        groups,
        automation,
        activeAutomation,
        channels,
        whatsappDelivery,
        recent: recent.map(item => ({
          ...item,
          organization: names.get(item.organization) || "—",
        })),
      },
    });
  } catch (error) {
    console.error("[ADMIN DASHBOARD]", error);
    res.status(500).json({
      success: false,
      message: "Unable to load dashboard.",
    });
  }
});

export default router;
