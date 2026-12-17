import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { z } from "zod";
import { createCipheriv, randomBytes } from "node:crypto";

import WhatsAppAccount from "../models/WhatsAppAccount";
import { Organization } from "../models/Organization";
import {
  decryptWhatsAppToken,
  verifyMetaWhatsAppAccount,
  verifyMetaWebhookSubscription,
} from "../services/metaWhatsAppService";

const accountSchema = z.object({
  organization: z.string().refine(Types.ObjectId.isValid, {
    message: "Invalid organization ID",
  }),
  name: z.string().trim().min(2).max(120),
  wabaId: z.string().trim().min(1),
  phoneNumberId: z.string().trim().min(1),
  displayPhoneNumber: z.string().trim().min(5),
  verifiedName: z.string().trim().optional(),
  qualityRating: z.string().trim().optional(),
  accessToken: z.string().trim().min(1).optional(),
});

const updateAccountSchema = accountSchema
  .omit({ organization: true })
  .partial()
  .extend({
    organization: z.string().refine(Types.ObjectId.isValid).optional(),
  });

const statusSchema = z.object({
  status: z.enum(["pending", "connected", "disconnected", "error"]),
});

function getEncryptionKey(): Buffer {
  const key = process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY;

  if (!key || !/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error(
      "WHATSAPP_TOKEN_ENCRYPTION_KEY must be a 64-character hex string",
    );
  }

  return Buffer.from(key, "hex");
}

function encryptToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);

  const encrypted = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);

  return {
    accessTokenEncrypted: encrypted.toString("hex"),
    accessTokenIv: iv.toString("hex"),
    accessTokenAuthTag: cipher.getAuthTag().toString("hex"),
  };
}

function handleError(res: Response, error: unknown, fallback: string) {
  console.error(fallback, error);

  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === 11000
  ) {
    return res.status(409).json({
      success: false,
      message: "This WhatsApp phone number ID is already registered.",
    });
  }

  return res.status(500).json({
    success: false,
    message: fallback,
  });
}

function isValidId(id: string) {
  return Types.ObjectId.isValid(id);
}

// GET /api/whatsapp-accounts
export async function listWhatsAppAccounts(req: Request, res: Response) {
  try {
    const organizationId =
      typeof req.query.organization === "string"
        ? req.query.organization
        : undefined;

    if (organizationId && !isValidId(organizationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID.",
      });
    }

    const filter = organizationId ? { organization: organizationId } : {};

    const accounts = await WhatsAppAccount.find(filter)
      .populate("organization", "name slug status")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      accounts,
      total: accounts.length,
    });
  } catch (error) {
    return handleError(res, error, "Unable to load WhatsApp accounts.");
  }
}

// GET /api/whatsapp-accounts/:id
export async function getWhatsAppAccount(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid WhatsApp account ID.",
      });
    }

    const account = await WhatsAppAccount.findById(id)
      .populate("organization", "name slug status")
      .lean();

    if (!account) {
      return res.status(404).json({
        success: false,
        message: "WhatsApp account not found.",
      });
    }

    return res.json({
      success: true,
      account,
    });
  } catch (error) {
    return handleError(res, error, "Unable to load WhatsApp account.");
  }
}

// POST /api/whatsapp-accounts
export async function createWhatsAppAccount(req: Request, res: Response) {
  try {
    const parsed = accountSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid account information.",
        errors: parsed.error.flatten(),
      });
    }

    const { accessToken, organization, ...accountData } = parsed.data;

    const organizationDoc = await Organization.findById(organization);

    if (!organizationDoc) {
      return res.status(404).json({
        success: false,
        message: "Organization not found.",
      });
    }

    if (organizationDoc.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "Only active organizations can add WhatsApp accounts.",
      });
    }

    const existing = await WhatsAppAccount.findOne({
      phoneNumberId: accountData.phoneNumberId,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "This Phone Number ID is already registered.",
      });
    }

    const tokenFields = accessToken ? encryptToken(accessToken) : {};

    const account = await WhatsAppAccount.create({
      ...accountData,
      organization,
      provider: "meta-cloud-api",
      status: "pending",
      ...tokenFields,
    });

    const safeAccount = await WhatsAppAccount.findById(account._id)
      .populate("organization", "name slug status")
      .lean();

    return res.status(201).json({
      success: true,
      message: "WhatsApp account created successfully.",
      account: safeAccount,
    });
  } catch (error) {
    return handleError(res, error, "Unable to create WhatsApp account.");
  }
}

// PATCH /api/whatsapp-accounts/:id
export async function updateWhatsAppAccount(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid WhatsApp account ID.",
      });
    }

    const parsed = updateAccountSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid account information.",
        errors: parsed.error.flatten(),
      });
    }

    const account = await WhatsAppAccount.findById(id);

    if (!account) {
      return res.status(404).json({
        success: false,
        message: "WhatsApp account not found.",
      });
    }

    const { accessToken, organization, ...updates } = parsed.data;

    if (organization) {
      const organizationDoc = await Organization.findById(organization);

      if (!organizationDoc || organizationDoc.status !== "active") {
        return res.status(400).json({
          success: false,
          message: "Select a valid active organization.",
        });
      }

      account.organization = new Types.ObjectId(organization);
    }

    Object.assign(account, updates);

    if (accessToken) {
      Object.assign(account, encryptToken(accessToken));

      // A new token requires a new connection verification.
      account.status = "pending";
      account.lastError = "";
    }

    await account.save();

    const safeAccount = await WhatsAppAccount.findById(id)
      .populate("organization", "name slug status")
      .lean();

    return res.json({
      success: true,
      message: "WhatsApp account updated successfully.",
      account: safeAccount,
    });
  } catch (error) {
    return handleError(res, error, "Unable to update WhatsApp account.");
  }
}

// PATCH /api/whatsapp-accounts/:id/status
export async function changeWhatsAppAccountStatus(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid WhatsApp account ID.",
      });
    }

    const parsed = statusSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid status.",
      });
    }

    const account = await WhatsAppAccount.findById(id);

    if (!account) {
      return res.status(404).json({
        success: false,
        message: "WhatsApp account not found.",
      });
    }

    // Connected status must only be set by a successful
    // Meta API verification flow, not by a manual request.
    if (parsed.data.status === "connected") {
      return res.status(400).json({
        success: false,
        message: "Use Meta connection verification to connect an account.",
      });
    }

    account.status = parsed.data.status;

    if (parsed.data.status === "disconnected") {
      account.webhookSubscribed = false;
      account.webhookVerifiedAt = null;
    }

    await account.save();

    return res.json({
      success: true,
      message: "WhatsApp account status updated.",
      account: account.toObject(),
    });
  } catch (error) {
    return handleError(res, error, "Unable to update WhatsApp account status.");
  }
}

// DELETE /api/whatsapp-accounts/:id
export async function deleteWhatsAppAccount(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid WhatsApp account ID.",
      });
    }

    const account = await WhatsAppAccount.findById(id);

    if (!account) {
      return res.status(404).json({
        success: false,
        message: "WhatsApp account not found.",
      });
    }

    if (account.status === "connected") {
      return res.status(400).json({
        success: false,
        message: "Disconnect the account before deleting it.",
      });
    }

    await account.deleteOne();

    return res.json({
      success: true,
      message: "WhatsApp account deleted successfully.",
    });
  } catch (error) {
    return handleError(res, error, "Unable to delete WhatsApp account.");
  }
}

export const verifyWhatsAppAccount = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const accountId = req.params.id;

  try {
    if (
      typeof accountId !== "string" ||
      !mongoose.Types.ObjectId.isValid(accountId)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid WhatsApp account ID.",
      });
      return;
    }

    const account = await WhatsAppAccount.findById(accountId).select(
      "+accessTokenEncrypted +accessTokenIv +accessTokenAuthTag",
    );

    if (!account) {
      res.status(404).json({
        success: false,
        message: "WhatsApp account not found.",
      });
      return;
    }

    if (!account.isActive) {
      res.status(400).json({
        success: false,
        message: "This WhatsApp account is inactive.",
      });
      return;
    }

    // Verify the credentials without returning the token.
    const accessToken = decryptWhatsAppToken({
      accessTokenEncrypted: account.accessTokenEncrypted,
      accessTokenIv: account.accessTokenIv,
      accessTokenAuthTag: account.accessTokenAuthTag,
    });

    const metaPhone = await verifyMetaWhatsAppAccount(
      account.phoneNumberId,
      account.wabaId,
      accessToken,
    );

    account.status = "connected";
    account.lastConnectedAt = new Date();
    account.lastError = undefined;

    if (metaPhone.verified_name) {
      account.verifiedName = metaPhone.verified_name;
    }

    if (metaPhone.display_phone_number) {
      account.displayPhoneNumber = metaPhone.display_phone_number;
    }

    if (metaPhone.quality_rating) {
      account.qualityRating = metaPhone.quality_rating;
    }

    await account.save();

    // Build an explicit response to avoid exposing encrypted credentials.
    res.status(200).json({
      success: true,
      message: "Meta WhatsApp credentials verified successfully.",
      account: {
        _id: account._id,
        organization: account.organization,
        name: account.name,
        provider: account.provider,
        wabaId: account.wabaId,
        phoneNumberId: account.phoneNumberId,
        displayPhoneNumber: account.displayPhoneNumber,
        verifiedName: account.verifiedName,
        qualityRating: account.qualityRating,
        status: account.status,
        tokenExpiresAt: account.tokenExpiresAt,
        webhookSubscribed: account.webhookSubscribed,
        webhookVerifiedAt: account.webhookVerifiedAt,
        lastConnectedAt: account.lastConnectedAt,
        lastError: account.lastError,
        isActive: account.isActive,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
      },
    });
  } catch (error) {
    console.error(
      "WhatsApp verification failed:",
      error instanceof Error ? error.name : "Unknown error",
    );

    const message =
      error instanceof Error ? error.message : "Meta verification failed.";

    // Do not expose arbitrary internal errors or credential material.
    const safeMessage =
      error instanceof Error && error.name === "MetaVerificationError"
        ? message
        : "Unable to verify WhatsApp account.";

    // A failed check must not leave a previously verified account
    // marked as connected.
    if (
      typeof accountId === "string" &&
      mongoose.Types.ObjectId.isValid(accountId)
    ) {
      try {
        await WhatsAppAccount.updateOne(
          { _id: accountId },
          {
            $set: {
              status: "error",
              lastError: safeMessage,
            },
          },
        );
      } catch {
        console.error("Unable to update verification failure status.");
      }
    }

    res.status(400).json({
      success: false,
      message: safeMessage,
    });
  }
};

export async function syncWhatsAppWebhook(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const accountId = String(req.params.id);

    if (!Types.ObjectId.isValid(accountId)) {
      res.status(400).json({
        success: false,
        message: "Invalid WhatsApp account ID.",
      });
      return;
    }

    const expectedAppId = process.env.META_APP_ID;

    if (!expectedAppId) {
      res.status(500).json({
        success: false,
        message: "META_APP_ID is not configured.",
      });
      return;
    }

    const account = await WhatsAppAccount.findById(accountId).select(
      "+accessTokenEncrypted +accessTokenIv +accessTokenAuthTag",
    );

    if (!account) {
      res.status(404).json({
        success: false,
        message: "WhatsApp account not found.",
      });
      return;
    }

    if (!account.isActive) {
      res.status(400).json({
        success: false,
        message: "This WhatsApp account is inactive.",
      });
      return;
    }

    const accessToken = decryptWhatsAppToken({
      accessTokenEncrypted: account.accessTokenEncrypted,
      accessTokenIv: account.accessTokenIv,
      accessTokenAuthTag: account.accessTokenAuthTag,
    });

    const subscribed = await verifyMetaWebhookSubscription(
      account.wabaId,
      accessToken,
      expectedAppId,
    );

    account.webhookSubscribed = subscribed;
    account.webhookVerifiedAt = subscribed ? new Date() : null;

    await account.save();

    res.status(200).json({
      success: true,
      message: subscribed
        ? "Meta webhook subscription verified successfully."
        : "The Meta app is not subscribed to this WABA.",
      account: {
        _id: account._id,
        organization: account.organization,
        wabaId: account.wabaId,
        phoneNumberId: account.phoneNumberId,
        status: account.status,
        webhookSubscribed: account.webhookSubscribed,
        webhookVerifiedAt: account.webhookVerifiedAt,
      },
    });
  } catch (error) {
    console.error(
      "WhatsApp webhook synchronization failed:",
      error instanceof Error ? error.name : "Unknown error",
      error instanceof Error && error.name === "MetaVerificationError"
        ? error.message.replace(/EA[A-Za-z0-9]{20,}/g, "[REDACTED]")
        : "",
    );

    res.status(500).json({
      success: false,
      message:
        error instanceof Error && error.name === "MetaVerificationError"
          ? error.message
          : "Unable to synchronize WhatsApp webhook.",
    });
  }
}
