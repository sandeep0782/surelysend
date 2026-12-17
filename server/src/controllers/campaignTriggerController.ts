import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";

import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRecipient from "../models/CampaignRecipient";
import CampaignRunRecipient from "../models/CampaignRunRecipient";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";

export async function triggerCampaign(req: Request, res: Response) {
  const campaignId = String(req.params.id);
  const authUser = req.authUser;

  if (!authUser) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  if (!Types.ObjectId.isValid(campaignId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid campaign ID",
    });
  }

  try {
    const result = await mongoose.connection.transaction(async (session) => {
      const campaign = await Campaign.findOneAndUpdate(
        {
          _id: campaignId,
          status: { $in: ["draft", "completed", "failed"] },
        },
        {
          $set: {
            status: "running",
            startedAt: new Date(),
            completedAt: null,
            lastError: "",
          },
        },
        { returnDocument: "after", session },
      );

      if (!campaign) {
        return null;
      }

      const recipients = await CampaignRecipient.find({
        campaign: campaign._id,
        organization: campaign.organization,
        optedIn: true,
        optedInAt: { $lte: new Date() },
        optInSource: { $exists: true, $nin: ["", null] },
      })
        .session(session)
        .lean();

      // Check current Master Contacts consent and suppression.
      const phoneNumbers = recipients.map((r) => r.phoneNumber);

      const [contacts, suppressions] = await Promise.all([
        Contact.find({
          organization: campaign.organization,
          phoneNumber: { $in: phoneNumbers },
          optedIn: true,
          isActive: true,
          optedInAt: { $lte: new Date() },
          optInSource: { $exists: true, $nin: ["", null] },
        }).session(session).lean(),

        WhatsAppSuppression.find({
          organization: campaign.organization,
          phoneNumber: { $in: phoneNumbers },
        }).session(session).lean(),
      ]);

      const allowedNumbers = new Set(
        contacts.map((contact) => contact.phoneNumber),
      );

      const suppressedNumbers = new Set(
        suppressions.map((item) => item.phoneNumber),
      );

      const eligibleRecipients = recipients.filter(
        (recipient) =>
          allowedNumbers.has(recipient.phoneNumber) &&
          !suppressedNumbers.has(recipient.phoneNumber),
      );

      if (eligibleRecipients.length === 0) {
        throw new Error("NO_RECIPIENTS");
      }

      const latestRun = await CampaignRun.findOne({
        campaign: campaign._id,
      })
        .sort({ runNumber: -1 })
        .session(session);

      const runNumber = (latestRun?.runNumber ?? 0) + 1;

      const [run] = await CampaignRun.create(
        [
          {
            organization: campaign.organization,
            campaign: campaign._id,
            runNumber,
            status: "queued",
            mode:
              process.env.CAMPAIGN_DRY_RUN === "false"
                ? "live"
                : "dry_run",
            totalRecipients: eligibleRecipients.length,
            triggeredBy: new Types.ObjectId(authUser.id),
          },
        ],
        { session },
      );

      await CampaignRunRecipient.insertMany(
        eligibleRecipients.map((recipient) => ({
          organization: campaign.organization,
          campaign: campaign._id,
          campaignRun: run._id,
          recipient: recipient._id,
          phoneNumber: recipient.phoneNumber,
          name: recipient.name ?? "",
          status: "pending",
        })),
        { session },
      );

      return {
        runId: run._id,
        runNumber,
        totalRecipients: eligibleRecipients.length,
      };
    });

    if (!result) {
      return res.status(409).json({
        success: false,
        message: "Campaign unavailable or already running",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Campaign run created. No messages sent yet.",
      ...result,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "NO_RECIPIENTS") {
      return res.status(400).json({
        success: false,
        message: "No consented recipients found",
      });
    }

    console.error("[TRIGGER CAMPAIGN ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to trigger campaign",
    });
  }
}
