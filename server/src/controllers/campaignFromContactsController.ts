import type { Request, Response } from "express";
import { Types } from "mongoose";

import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRecipient from "../models/CampaignRecipient";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";

export async function addCampaignFromContacts(req: Request, res: Response) {
  try {
    const campaignId = String(req.params.id);

    if (!Types.ObjectId.isValid(campaignId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID",
      });
    }

    const campaign = await Campaign.findOne({
      _id: campaignId,
      status: { $in: ["draft", "completed", "failed"] },
    });

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Eligible campaign not found",
      });
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      organization: campaign.organization,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      return res.status(409).json({
        success: false,
        message: "Campaign run is active",
      });
    }

    const contactIds = req.body?.contactIds;

    if (
      !Array.isArray(contactIds) ||
      contactIds.length === 0 ||
      contactIds.length > 1000 ||
      contactIds.some(
        (id: unknown) =>
          typeof id !== "string" || !Types.ObjectId.isValid(id)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Select 1 to 1000 valid Master Contacts",
      });
    }

    const contacts = await Contact.find({
      _id: { $in: contactIds },
      organization: campaign.organization,
      isActive: true,
      optedIn: true,
      $or: [
          {
            optedInAt: { $type: "date", $lte: new Date() },
          },
          {
            optInSource: "admin_verified_existing_consent",
            consentApprovedAt: { $type: "date", $lte: new Date() },
            consentStatus: "opted_in",
          },
        ],
        consentStatus: { $ne: "opted_out" },
      optInSource: { $exists: true, $nin: ["", null] },
    }).lean();

    const suppressed = await WhatsAppSuppression.find({
      organization: campaign.organization,
      phoneNumber: { $in: contacts.map((c) => c.phoneNumber) },
    }).select("phoneNumber").lean();

    const blocked = new Set(suppressed.map((s) => s.phoneNumber));

    const eligible = contacts.filter(
      (contact) => !blocked.has(contact.phoneNumber),
    );

    if (eligible.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No eligible Master Contacts found",
        eligible: 0,
        inserted: 0,
      });
    }

    const operations = eligible.map((contact) => ({
      updateOne: {
        filter: {
          campaign: campaign._id,
          phoneNumber: contact.phoneNumber,
        },
        update: {
          $setOnInsert: {
            organization: campaign.organization,
            campaign: campaign._id,
            phoneNumber: contact.phoneNumber,
            name: contact.name,
            optedIn: true,
            optInSource: contact.optInSource,
            optedInAt: contact.optedInAt,
            consentApprovedAt: contact.consentApprovedAt,
            status: "pending",
          },
        },
        upsert: true,
      },
    }));

    const result = await CampaignRecipient.bulkWrite(operations, {
      ordered: false,
    });

    const totalRecipients = await CampaignRecipient.countDocuments({
      campaign: campaign._id,
      organization: campaign.organization,
    });

    await Campaign.updateOne(
      { _id: campaign._id, organization: campaign.organization },
      { $set: { totalRecipients } },
    );

    return res.status(200).json({
      success: true,
      message: "Master Contacts added to campaign",
      eligible: eligible.length,
      inserted: result.upsertedCount,
      duplicates: eligible.length - result.upsertedCount,
      totalRecipients,
    });
  } catch (error) {
    console.error("[CAMPAIGN FROM CONTACTS ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add Master Contacts",
    });
  }
}
