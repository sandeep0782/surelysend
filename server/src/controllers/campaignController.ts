import CampaignRecipient from "../models/CampaignRecipient";
import CampaignRun from "../models/CampaignRun";
import type { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import Campaign, { type CampaignStatus } from "../models/Campaign";
import WhatsAppAccount from "../models/WhatsAppAccount";
import WhatsAppQrConnection from "../models/WhatsAppQrConnection";
import { Organization } from "../models/Organization";

const objectIdSchema = z
  .string()
  .refine((value) => Types.ObjectId.isValid(value), {
    message: "Invalid MongoDB ObjectId",
  });

const createCampaignSchema = z
  .object({
    organization: objectIdSchema,

    senderType: z.enum(["cloud-api", "qr-session"]).default("cloud-api"),
    whatsAppAccount: objectIdSchema.optional(),
    whatsAppQrConnection: objectIdSchema.optional(),

    name: z.string().trim().min(2).max(150),

    description: z.string().trim().max(1000).optional(),

    templateVariables: z.array(z.string().trim().max(500)).max(20).default([]),

    headerTextVariables: z.array(z.string().trim().max(500)).max(5).default([]),

    headerImageUrl: z
      .string()
      .trim()
      .max(2000)
      .url("Invalid header image URL")
      .or(z.literal(""))
      .optional(),
        productUrl: z.string().trim().max(2048).url().refine(v => !v || /^https?:\/\//.test(v)).or(z.literal("")).optional(),

    templateName: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]+$/, "Invalid WhatsApp template name")
      .optional(),

    messageText: z.string().trim().max(4096).optional(),

    languageCode: z
      .string()
      .trim()
      .regex(/^[a-zA-Z_]{2,15}$/, "Invalid language code")
      .default("en_US"),
  })
  .strict();

// POST /api/campaigns
export async function createCampaign(req: Request, res: Response) {
  try {
    const authUser = req.authUser;

    if (!authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = createCampaignSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign information.",
        errors: parsed.error.flatten(),
      });
    }

    const {
      organization,
      senderType,
      whatsAppAccount,
      whatsAppQrConnection,
      name,
      description,
      templateName,
      messageText,
      languageCode,
      templateVariables,
      headerTextVariables,
      headerImageUrl,
      productUrl,
    } = parsed.data;

    // Verify organization exists and is active.
    const organizationDoc = await Organization.findById(organization);

    if (!organizationDoc || organizationDoc.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "Select a valid active organization.",
      });
    }

    if (senderType === "cloud-api" && !templateName) {
      return res.status(400).json({
        success: false,
        message: "Cloud API campaigns require an approved template.",
      });
    }

    if (senderType === "qr-session" && !messageText?.trim()) {
      return res.status(400).json({
        success: false,
        message: "QR drafts require message text.",
      });
    }

    let selectedAccount = null;
    let selectedQrConnection = null;

    if (senderType === "cloud-api") {
      if (!whatsAppAccount || whatsAppQrConnection) {
        return res.status(400).json({
          success: false,
          message: "Select a Cloud API account only.",
        });
      }

      selectedAccount = await WhatsAppAccount.findOne({
        _id: whatsAppAccount,
        organization: organizationDoc._id,
        status: "connected",
        isActive: true,
      });

      if (!selectedAccount) {
        return res.status(400).json({
          success: false,
          message: "Select a connected Cloud API account.",
        });
      }
    } else {
      if (!whatsAppQrConnection || whatsAppAccount) {
        return res.status(400).json({
          success: false,
          message: "Select a QR connection only.",
        });
      }

      selectedQrConnection = await WhatsAppQrConnection.findOne({
        _id: whatsAppQrConnection,
        organization: organizationDoc._id,
        status: "connected",
        isActive: true,
      });

      if (!selectedQrConnection) {
        return res.status(400).json({
          success: false,
          message: "Select an active connected QR account.",
        });
      }
    }

    // Draft creation never sends WhatsApp messages.
    const campaign = await Campaign.create({
      organization: organizationDoc._id,
      senderType,
      whatsAppAccount: selectedAccount?._id,
      whatsAppQrConnection: selectedQrConnection?._id ?? null,
      name,
      description: description ?? "",
      templateName: senderType === "cloud-api" ? templateName : "",
      messageText: senderType === "qr-session" ? messageText : "",
      languageCode,
      templateVariables,
      headerTextVariables,
      headerImageUrl: headerImageUrl ?? "",
      productUrl: senderType === "qr-session" ? productUrl ?? "" : "",
      status: "draft",
      totalRecipients: 0,
      sentCount: 0,
      deliveredCount: 0,
      readCount: 0,
      failedCount: 0,
      createdBy: new Types.ObjectId(authUser.id),
    });

    return res.status(201).json({
      success: true,
      message: "Campaign draft created successfully.",
      campaign: {
        _id: campaign._id,
        organization: campaign.organization,
        senderType: campaign.senderType,
        whatsAppAccount: campaign.whatsAppAccount,
        whatsAppQrConnection: campaign.whatsAppQrConnection,
        name: campaign.name,
        description: campaign.description,
        templateName: campaign.templateName,
        messageText: campaign.messageText,
        headerTextVariables: campaign.headerTextVariables,
        languageCode: campaign.languageCode,
        templateVariables: campaign.templateVariables,
        status: campaign.status,
        totalRecipients: campaign.totalRecipients,
        sentCount: campaign.sentCount,
        deliveredCount: campaign.deliveredCount,
        readCount: campaign.readCount,
        failedCount: campaign.failedCount,
        createdBy: campaign.createdBy,
        createdAt: campaign.createdAt,
        updatedAt: campaign.updatedAt,
      },
    });
  } catch (error) {
    console.error("[CREATE CAMPAIGN ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create campaign.",
    });
  }
}

// GET /api/campaigns
export async function listCampaigns(req: Request, res: Response) {
  try {
    const querySchema = z.object({
      organization: z
        .string()
        .refine((value) => Types.ObjectId.isValid(value))
        .optional(),

      status: z
        .enum([
          "draft",
          "scheduled",
          "running",
          "paused",
          "completed",
          "failed",
          "cancelled",
        ])
        .optional(),

      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    });

    const parsed = querySchema.safeParse(req.query);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign filters.",
        errors: parsed.error.flatten(),
      });
    }

    const { organization, status, page, limit } = parsed.data;

    const filter: {
      organization?: Types.ObjectId;
      status?: CampaignStatus;
    } = {};

    if (organization) {
      filter.organization = new Types.ObjectId(organization);
    }

    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [campaigns, total] = await Promise.all([
      Campaign.find(filter)
        .populate("organization", "name slug status")
        .populate("whatsAppAccount", "name displayPhoneNumber status")
        .populate("whatsAppQrConnection", "name displayPhoneNumber status")
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Campaign.countDocuments(filter),
    ]);

    const campaignIds = campaigns.map((item) => item._id);

    const latestRuns = campaignIds.length
      ? await CampaignRun.aggregate([
          { $match: { campaign: { $in: campaignIds } } },
          { $sort: { campaign: 1, runNumber: -1 } },
          {
            $group: {
              _id: "$campaign",
              status: { $first: "$status" },
              mode: { $first: "$mode" },
              nextSendAt: { $first: "$nextSendAt" },
              qrProcessingStartedAt: {
                $first: "$qrProcessingStartedAt",
              },
              qrProcessingRecipient: {
                $first: "$qrProcessingRecipient",
              },
            },
          },
        ])
      : [];

    const runsByCampaign = new Map(
      latestRuns.map((run) => [String(run._id), run])
    );

    const campaignsWithSchedule = campaigns.map((item) => ({
      ...item,
      latestRun: runsByCampaign.get(String(item._id)) ?? null,
    }));

    return res.status(200).json({
      success: true,
      campaigns: campaignsWithSchedule,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[LIST CAMPAIGNS ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve campaigns.",
    });
  }
}

// GET /api/campaigns/:id
export async function getCampaign(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID.",
      });
    }

    const campaign = await Campaign.findById(id)
      .populate("organization", "name slug status")
      .populate("whatsAppAccount", "name displayPhoneNumber status")
        .populate("whatsAppQrConnection", "name displayPhoneNumber status")
      .populate("createdBy", "name email")
      .lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    return res.status(200).json({
      success: true,
      campaign,
    });
  } catch (error) {
    console.error("[GET CAMPAIGN ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve campaign.",
    });
  }
}

// PATCH /api/campaigns/:id
export async function updateCampaign(req: Request, res: Response) {
  try {
    const authUser = req.authUser;

    if (!authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const id = String(req.params.id);

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID.",
      });
    }

    const updateSchema = z
      .object({
        templateVariables: z
          .array(z.string().trim().max(500))
          .max(20)
          .optional(),

        headerImageUrl: z
          .string()
          .trim()
          .max(2000)
          .url("Invalid header image URL")
          .or(z.literal(""))
          .optional(),
        productUrl: z.string().trim().max(2048).url().refine(v => !v || /^https?:\/\//.test(v)).or(z.literal("")).optional(),
        whatsAppAccount: objectIdSchema.optional(),
        whatsAppQrConnection: objectIdSchema.optional(),
        messageText: z.string().trim().max(4096).optional(),
        name: z.string().trim().min(2).max(150).optional(),
        description: z.string().trim().max(1000).optional(),
        headerTextVariables: z
          .array(z.string().trim().max(500))
          .max(5)
          .optional(),
        templateName: z
          .string()
          .trim()
          .regex(/^[a-z0-9_]+$/, "Invalid WhatsApp template name")
          .optional(),
        languageCode: z
          .string()
          .trim()
          .regex(/^[a-zA-Z_]{2,15}$/, "Invalid language code")
          .optional(),
      })
      .strict()
      .refine((data) => Object.keys(data).length > 0, {
        message: "Provide at least one field to update.",
      });

    const parsed = updateSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign information.",
        errors: parsed.error.flatten(),
      });
    }

    const organizationScope =
      authUser.role === "super-admin"
        ? { _id: id }
        : {
            _id: id,
            organization: authUser.organizationId,
          };

    const existing = await Campaign.findOne(organizationScope);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    if (!["draft", "completed", "failed"].includes(existing.status)) {
      return res.status(409).json({
        success: false,
        message: "Only draft, completed, or failed campaigns can be edited.",
      });
    }

    const activeRun = await CampaignRun.exists({
      campaign: existing._id,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      return res.status(409).json({
        success: false,
        message: "Campaign cannot be edited while a run is queued or running.",
      });
    }

    const isQrCampaign = existing.senderType === "qr-session";

    if (isQrCampaign) {
      if (parsed.data.whatsAppAccount !== undefined ||
          parsed.data.templateName !== undefined ||
          parsed.data.languageCode !== undefined ||
          parsed.data.templateVariables !== undefined ||
          parsed.data.headerTextVariables !== undefined) {
        return res.status(400).json({
          success: false,
          message: "QR drafts cannot use Cloud API template fields.",
        });
      }

      if (parsed.data.messageText !== undefined &&
          !parsed.data.messageText.trim()) {
        return res.status(400).json({
          success: false,
          message: "QR message text cannot be empty.",
        });
      }

      if (parsed.data.whatsAppQrConnection) {
        const qrConnection = await WhatsAppQrConnection.findOne({
          _id: parsed.data.whatsAppQrConnection,
          organization: existing.organization,
          status: "connected",
          isActive: true,
        });

        if (!qrConnection) {
          return res.status(400).json({
            success: false,
            message: "Select a connected QR account belonging to this organization.",
          });
        }
      }
    } else {
      if (parsed.data.whatsAppQrConnection !== undefined ||
          parsed.data.messageText !== undefined ||
          parsed.data.productUrl !== undefined) {
        return res.status(400).json({
          success: false,
          message: "Cloud API campaigns cannot use QR sender fields.",
        });
      }
    }

    // A WhatsApp account must belong to the campaign's
    // existing organization.
    if (parsed.data.whatsAppAccount) {
      const account = await WhatsAppAccount.findOne({
        _id: parsed.data.whatsAppAccount,
        organization: existing.organization,
        status: "connected",
        isActive: true,
      });

      if (!account) {
        return res.status(400).json({
          success: false,
          message:
            "Select a connected WhatsApp account belonging to this organization.",
        });
      }
    }

    const campaign = await Campaign.findOneAndUpdate(
      {
        _id: id,
        status: { $in: ["draft", "completed", "failed"] },
      },
      {
        $set: {
          ...parsed.data,
          updatedBy: new Types.ObjectId(authUser.id),
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!campaign) {
      return res.status(409).json({
        success: false,
        message: "Campaign is no longer editable.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Campaign updated successfully.",
      campaign,
    });
  } catch (error) {
    console.error("[UPDATE CAMPAIGN ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update campaign.",
    });
  }
}

export async function deleteCampaign(req: Request, res: Response) {
  const campaignId = String(req.params.id);
  const authUser = req.authUser;

  if (!authUser) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  if (
    authUser.role !== "super-admin" &&
    (
      !authUser.organizationId ||
      !["organization-admin", "campaign-manager"].includes(authUser.role)
    )
  ) {
    return res.status(403).json({
      success: false,
      message: "Campaign deletion permission required.",
    });
  }

  const organizationScope =
    authUser.role === "super-admin"
      ? {}
      : { organization: authUser.organizationId };

  if (!Types.ObjectId.isValid(campaignId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid campaign ID.",
    });
  }

  try {
    await Campaign.db.transaction(async (session) => {
      const campaign = await Campaign.findOneAndUpdate(
        { _id: campaignId, status: "draft", ...organizationScope },
        { $set: { status: "cancelled" } },
        { returnDocument: "after", session },
      );

      if (!campaign) {
        throw new Error("NOT_DELETABLE");
      }

      const db = Campaign.db.db;

      if (!db) {
        throw new Error("Database unavailable");
      }

      for (const collection of [
        "campaignruns",
        "campaignrunrecipients",
        "whatsappmessages",
      ]) {
        const existing = await db
          .collection(collection)
          .findOne({ campaign: campaign._id }, { session });

        if (existing) {
          throw new Error("HAS_HISTORY");
        }
      }

      await CampaignRecipient.deleteMany(
        { campaign: campaign._id },
        { session },
      );

      await Campaign.deleteOne(
        { _id: campaign._id, status: "cancelled" },
        { session },
      );
    });

    return res.json({
      success: true,
      message: "Campaign deleted successfully.",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      ["NOT_DELETABLE", "HAS_HISTORY"].includes(error.message)
    ) {
      return res.status(409).json({
        success: false,
        message:
          error.message === "HAS_HISTORY"
            ? "Campaign has execution history and cannot be deleted."
            : "Only draft campaigns without active runs can be deleted.",
      });
    }

    console.error("[DELETE CAMPAIGN ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete campaign.",
    });
  }
}
