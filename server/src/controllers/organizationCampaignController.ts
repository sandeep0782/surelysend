import type { Request, Response } from "express";
import Campaign from "../models/Campaign";
import CampaignRecipient from "../models/CampaignRecipient";
import CampaignRun from "../models/CampaignRun";

export async function listOrganizationCampaigns(
  req: Request,
  res: Response,
) {
  const user = req.authUser;

  if (
    !user?.organizationId ||
    !["organization-admin", "campaign-manager", "viewer"].includes(user.role)
  ) {
    return res.status(403).json({
      success: false,
      message: "Organization access required.",
    });
  }

  const parsed = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  }).safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid pagination parameters.",
    });
  }

  try {
    const { page, limit } = parsed.data;
    const filter = { organization: user.organizationId };

    const [campaigns, total] = await Promise.all([
      Campaign.find(filter)
        .select(
          "name description senderType status scheduledAt " +
          "totalRecipients sentCount deliveredCount readCount failedCount " +
          "createdAt updatedAt"
        )
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Campaign.countDocuments(filter),
    ]);

    const campaignIds = campaigns.map((item) => item._id);

    const latestRuns = campaignIds.length
      ? await CampaignRun.aggregate([
          {
            $match: {
              organization: new Types.ObjectId(user.organizationId),
              campaign: { $in: campaignIds },
            },
          },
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

    return res.json({
      success: true,
      campaigns: campaigns.map((campaign) => ({
        ...campaign,
        latestRun:
          runsByCampaign.get(String(campaign._id)) ?? null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("[ORGANIZATION CAMPAIGN LIST ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load campaigns.",
    });
  }
}

import { Types } from "mongoose";
import { z } from "zod";
import WhatsAppAccount from "../models/WhatsAppAccount";
import WhatsAppQrConnection from "../models/WhatsAppQrConnection";
import { Organization } from "../models/Organization";

const createSchema = z.object({
  senderType: z.enum(["cloud-api", "qr-session"]).default("cloud-api"),
  whatsAppAccount: z.string().optional(),
  whatsAppQrConnection: z.string().optional(),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).optional(),
  templateName: z.string().trim().regex(/^[a-z0-9_]+$/).optional(),
  messageText: z.string().trim().max(4096).optional(),
  languageCode: z.string().trim().default("en_US"),
  templateVariables: z.array(z.string()).max(20).default([]),
  headerTextVariables: z.array(z.string()).max(5).default([]),
  headerImageUrl: z.string().trim().max(2000).optional(),
  productUrl: z.string().trim().max(2048).url().refine(v => !v || /^https?:\/\//.test(v)).or(z.literal("")).optional(),
}).strict();

export async function createOrganizationCampaign(
  req: Request,
  res: Response,
) {
  const user = req.authUser;

  if (
    !user ||
    !user.organizationId ||
    !["organization-admin", "campaign-manager"].includes(user.role)
  ) {
    return res.status(403).json({
      success: false,
      message: "Campaign creation permission required.",
    });
  }

  const parsed = createSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid campaign information.",
      errors: parsed.error.flatten(),
    });
  }

  const data = parsed.data;
  const organization = user.organizationId;

  try {
    const org = await Organization.findById(organization);

    if (!org || org.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Organization is not active.",
      });
    }

    let whatsAppAccount: Types.ObjectId | undefined;
    let whatsAppQrConnection: Types.ObjectId | undefined;

    if (data.senderType === "cloud-api") {
      if (
        !data.templateName ||
        !data.whatsAppAccount ||
        data.whatsAppQrConnection ||
        !Types.ObjectId.isValid(data.whatsAppAccount)
      ) {
        return res.status(400).json({
          success: false,
          message: "Select a valid Cloud API account and template.",
        });
      }

      const account = await WhatsAppAccount.findOne({
        _id: data.whatsAppAccount,
        organization,
        status: "connected",
        isActive: true,
      });

      if (!account) {
        return res.status(400).json({
          success: false,
          message: "Connected Cloud API account not found.",
        });
      }

      whatsAppAccount = account._id as Types.ObjectId;
    } else {
      if (
        !data.messageText ||
        !data.whatsAppQrConnection ||
        data.whatsAppAccount ||
        !Types.ObjectId.isValid(data.whatsAppQrConnection)
      ) {
        return res.status(400).json({
          success: false,
          message: "Select a valid QR connection and message.",
        });
      }

      const connection = await WhatsAppQrConnection.findOne({
        _id: data.whatsAppQrConnection,
        organization,
        status: "connected",
        isActive: true,
      });

      if (!connection) {
        return res.status(400).json({
          success: false,
          message: "Connected QR account not found.",
        });
      }

      whatsAppQrConnection = connection._id as Types.ObjectId;
    }

    const campaign = await Campaign.create({
      organization: new Types.ObjectId(organization),
      senderType: data.senderType,
      whatsAppAccount,
      whatsAppQrConnection: whatsAppQrConnection ?? null,
      name: data.name,
      description: data.description ?? "",
      templateName: data.senderType === "cloud-api" ? data.templateName : "",
      messageText: data.senderType === "qr-session" ? data.messageText : "",
      languageCode: data.languageCode,
      templateVariables: data.templateVariables,
      headerTextVariables: data.headerTextVariables,
      headerImageUrl: data.headerImageUrl ?? "",
      productUrl: data.senderType === "qr-session" ? data.productUrl ?? "" : "",
      status: "draft",
      totalRecipients: 0,
      createdBy: new Types.ObjectId(user.id),
    });

    return res.status(201).json({
      success: true,
      message: "Campaign draft created.",
      campaign,
    });
  } catch (error) {
    console.error("[ORGANIZATION CAMPAIGN CREATE ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create campaign.",
    });
  }
}

export async function getOrganizationCampaign(
  req: Request,
  res: Response,
) {
  const user = req.authUser;

  if (
    !user ||
    !user.organizationId ||
    !["organization-admin", "campaign-manager", "viewer"].includes(user.role)
  ) {
    return res.status(403).json({
      success: false,
      message: "Organization access required.",
    });
  }

  const id = String(req.params.id);

  if (!Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid campaign ID.",
    });
  }

  try {
    const campaign = await Campaign.findOne({
      _id: id,
      organization: user.organizationId,
    })
      .populate("organization", "name")
      .populate("whatsAppAccount", "name displayPhoneNumber")
      .populate(
        "whatsAppQrConnection",
        "name displayPhoneNumber status",
      )
      .lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    return res.json({
      success: true,
      campaign,
    });
  } catch (error) {
    console.error("[ORGANIZATION CAMPAIGN DETAILS ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load campaign.",
    });
  }
}

export async function listOrganizationCampaignRecipients(
  req: Request,
  res: Response,
) {
  const user = req.authUser;

  if (
    !user ||
    !user.organizationId ||
    !["organization-admin", "campaign-manager", "viewer"].includes(user.role)
  ) {
    return res.status(403).json({
      success: false,
      message: "Organization access required.",
    });
  }

  const id = String(req.params.id);

  if (!Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid campaign ID.",
    });
  }

  const parsed = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }).safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid pagination parameters.",
    });
  }

  try {
    const campaign = await Campaign.findOne({
      _id: id,
      organization: user.organizationId,
    }).select("_id name status totalRecipients").lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
    }

    const { page, limit } = parsed.data;

    const filter = {
      organization: user.organizationId,
      campaign: campaign._id,
    };

    const [recipients, total] = await Promise.all([
      CampaignRecipient.find(filter)
        .select(
          "phoneNumber name optedIn optInSource optedInAt status createdAt"
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      CampaignRecipient.countDocuments(filter),
    ]);

    return res.json({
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
    console.error("[ORGANIZATION RECIPIENT LIST ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load campaign recipients.",
    });
  }
}
