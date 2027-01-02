import CampaignRun from "../models/CampaignRun";
import Contact from "../models/Contact";
import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import Campaign from "../models/Campaign";
import CampaignRecipient, {
  type CampaignRecipientStatus,
} from "../models/CampaignRecipient";

const recipientSchema = z
  .object({
    phoneNumber: z
      .string()
      .trim()
      .regex(
        /^[1-9]\d{7,14}$/,
        "Use international format without + or spaces.",
      ),
    name: z.string().trim().max(150).optional(),

    optedIn: z.literal(true),
    optInSource: z.string().trim().min(2).max(250),
    optedInAt: z.iso
      .datetime({ offset: true })
      .transform((value) => new Date(value)),
  })
  .strict();

const addRecipientsSchema = z
  .object({
    recipients: z.array(recipientSchema).min(1).max(1000),
  })
  .strict();

export async function addCampaignRecipients(req: Request, res: Response) {
  try {
    const campaignId = String(req.params.id);

    if (!Types.ObjectId.isValid(campaignId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID.",
      });
    }

    const parsed = addRecipientsSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid recipient data.",
        errors: parsed.error.flatten(),
      });
    }

    const campaign = await Campaign.findById(campaignId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    if (!["draft", "completed", "failed"].includes(campaign.status)) {
      return res.status(409).json({
        success: false,
        message: "Recipients cannot be added in this campaign status.",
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
        message: "Cannot add recipients while a campaign run is active.",
      });
    }

    const now = new Date();

    const recipients = parsed.data.recipients;

    if (recipients.some((recipient) => recipient.optedInAt > now)) {
      return res.status(400).json({
        success: false,
        message: "Opt-in date cannot be in the future.",
      });
    }

    // Deduplicate numbers within the incoming request.
    const uniqueRecipients = Array.from(
      new Map(
        recipients.map((recipient) => [recipient.phoneNumber, recipient]),
      ).values(),
    );

    // Synchronize manually added recipients with Master Contacts.
    // Never overwrite existing consent or suppression settings.
    await Contact.bulkWrite(
      uniqueRecipients.map((recipient) => ({
        updateOne: {
          filter: {
            organization: campaign.organization,
            phoneNumber: recipient.phoneNumber,
          },
          update: {
            $setOnInsert: {
              organization: campaign.organization,
              phoneNumber: recipient.phoneNumber,
              name: recipient.name ?? "",
              optedIn: true,
              consentStatus: "opted_in",
              optInSource: recipient.optInSource,
              optedInAt: recipient.optedInAt,
              isActive: true,
            },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );

    const operations = uniqueRecipients.map((recipient) => ({
      updateOne: {
        filter: {
          campaign: campaign._id,
          phoneNumber: recipient.phoneNumber,
        },
        update: {
          $setOnInsert: {
            organization: campaign.organization,
            campaign: campaign._id,
            phoneNumber: recipient.phoneNumber,
            name: recipient.name ?? "",
            optedIn: true,
            optInSource: recipient.optInSource,
            optedInAt: recipient.optedInAt,
            status: "pending",
          },
        },
        upsert: true,
      },
    }));

    try {
      await CampaignRecipient.bulkWrite(operations, {
        ordered: false,
      });
    } catch (error) {
      console.error("[RECIPIENT BULK WRITE ERROR]", error);

      // A concurrent request may have inserted the same number.
      // Count the actual records below rather than trusting
      // bulk-write insertion counts.
      const existing = await CampaignRecipient.countDocuments({
        campaign: campaign._id,
        phoneNumber: {
          $in: uniqueRecipients.map((r) => r.phoneNumber),
        },
      });

      if (existing !== uniqueRecipients.length) {
        throw error;
      }
    }

    const totalRecipients = await CampaignRecipient.countDocuments({
      campaign: campaign._id,
    });

    await Campaign.updateOne(
      {
        _id: campaign._id,
        organization: campaign.organization,
        status: { $in: ["draft", "completed", "failed"] },
      },
      { $set: { totalRecipients } },
    );

    return res.status(200).json({
      success: true,
      message: "Recipients processed successfully.",
      submitted: recipients.length,
      uniqueSubmitted: uniqueRecipients.length,
      totalRecipients,
    });
  } catch (error) {
    console.error("[ADD CAMPAIGN RECIPIENTS ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add campaign recipients.",
    });
  }
}

export async function listCampaignRecipients(req: Request, res: Response) {
  try {
    const campaignId = String(req.params.id);

    if (!Types.ObjectId.isValid(campaignId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID.",
      });
    }

    const querySchema = z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      status: z
        .enum([
          "pending",
          "queued",
          "sent",
          "delivered",
          "read",
          "failed",
          "skipped",
        ])
        .optional(),
    });

    const parsed = querySchema.safeParse(req.query);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters.",
        errors: parsed.error.flatten(),
      });
    }

    const campaign = await Campaign.findById(campaignId)
      .select("_id name status totalRecipients")
      .lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    const { page, limit, status } = parsed.data;

    const filter: {
      campaign: Types.ObjectId;
      status?: CampaignRecipientStatus;
    } = {
      campaign: new Types.ObjectId(campaignId),
    };

    if (status) {
      filter.status = status;
    }

    const [recipients, total] = await Promise.all([
      CampaignRecipient.find(filter)
        .select(
          "phoneNumber name optedIn optInSource optedInAt status sentAt deliveredAt readAt failureReason createdAt",
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      CampaignRecipient.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      campaign,
      recipients,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[LIST CAMPAIGN RECIPIENTS ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve campaign recipients.",
    });
  }
}

// PATCH /api/campaigns/:id/recipients/:recipientId
export async function updateCampaignRecipient(req: Request, res: Response) {
  try {
    const campaignId = String(req.params.id);
    const recipientId = String(req.params.recipientId);

    if (!Types.ObjectId.isValid(campaignId) ||
        !Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign or recipient ID.",
      });
    }

    const parsed = z.object({
      name: z.string().trim().max(150),
      phoneNumber: z.string().trim().regex(
        /^[1-9]\d{7,14}$/,
        "Use international format without + or spaces."
      ),
    }).strict().safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid recipient information.",
        errors: parsed.error.flatten(),
      });
    }

    const campaign = await Campaign.findById(campaignId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    if (!["draft", "completed", "failed"].includes(campaign.status)) {
      return res.status(409).json({
        success: false,
        message: "Campaign recipients cannot be edited in this status.",
      });
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      return res.status(409).json({
        success: false,
        message: "Cannot edit recipients while a campaign run is active.",
      });
    }

    const recipient = await CampaignRecipient.findOne({
      _id: recipientId,
      campaign: campaign._id,
    });

    if (!recipient) {
      return res.status(404).json({
        success: false,
        message: "Recipient not found.",
      });
    }

    const duplicate = await CampaignRecipient.exists({
      campaign: campaign._id,
      phoneNumber: parsed.data.phoneNumber,
      _id: { $ne: recipient._id },
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "This phone number already exists in the campaign.",
      });
    }

    if (recipient.phoneNumber !== parsed.data.phoneNumber) {
      return res.status(400).json({
        success: false,
        message:
          "Add the new phone number as a separate campaign recipient.",
      });
    }

    recipient.name = parsed.data.name;

    await recipient.save();

    return res.status(200).json({
      success: true,
      message: "Recipient updated successfully.",
      recipient,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "This phone number already exists in the campaign.",
      });
    }

    console.error("[UPDATE CAMPAIGN RECIPIENT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update recipient.",
    });
  }
}


// DELETE /api/campaigns/:id/recipients/:recipientId
export async function deleteCampaignRecipient(req: Request, res: Response) {
  try {
    const campaignId = String(req.params.id);
    const recipientId = String(req.params.recipientId);

    if (
      !Types.ObjectId.isValid(campaignId) ||
      !Types.ObjectId.isValid(recipientId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign or recipient ID.",
      });
    }

    const campaign = await Campaign.findById(campaignId);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    if (!["draft", "completed", "failed"].includes(campaign.status)) {
      return res.status(409).json({
        success: false,
        message: "Recipients cannot be deleted in this campaign status.",
      });
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete recipients while a campaign run is active.",
      });
    }

    const recipient = await CampaignRecipient.findOneAndDelete({
      _id: recipientId,
      campaign: campaign._id,
    });

    if (!recipient) {
      return res.status(404).json({
        success: false,
        message: "Recipient not found in this campaign.",
      });
    }

    const totalRecipients = await CampaignRecipient.countDocuments({
      campaign: campaign._id,
    });

    await Campaign.updateOne(
      { _id: campaign._id },
      { $set: { totalRecipients } }
    );

    return res.status(200).json({
      success: true,
      message: "Recipient removed from campaign successfully.",
      totalRecipients,
    });
  } catch (error) {
    console.error("[DELETE CAMPAIGN RECIPIENT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete campaign recipient.",
    });
  }
}
