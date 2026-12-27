import type { Request, Response } from "express";
import mongoose from "mongoose";

import WhatsAppMessage from "../models/WhatsAppMessage";
import WhatsAppAccount from "../models/WhatsAppAccount";
import { sendWhatsAppTemplate } from "../services/whatsAppMessageService";
import { validateCampaignTemplate } from "../services/whatsAppTemplateValidationService";

export async function sendTestWhatsAppMessage(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const authUser = req.authUser;

    if (!authUser || authUser.role !== "super-admin") {
      res.status(403).json({
        success: false,
        message: "Super Admin access required.",
      });
      return;
    }

    const {
      accountId,
      recipient,
      templateName,
      languageCode = "en_US",
    } = req.body ?? {};

    if (
      typeof accountId !== "string" ||
      !mongoose.isValidObjectId(accountId) ||
      typeof recipient !== "string" ||
      typeof templateName !== "string" ||
      typeof languageCode !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid message details.",
      });
      return;
    }

    if (
      !/^[1-9]\d{7,14}$/.test(recipient) ||
      !/^[a-z0-9_]+$/.test(templateName) ||
      !/^[a-zA-Z_]{2,15}$/.test(languageCode)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid recipient or template details.",
      });
      return;
    }

    const debugAccount = await WhatsAppAccount.findById(accountId).lean();

    console.log("[WHATSAPP ACCOUNT LOOKUP]", {
      requestedAccountId: accountId,
      database: WhatsAppAccount.db.name,
      collection: WhatsAppAccount.collection.name,
      accountExists: !!debugAccount,
      actualStatus: debugAccount?.status,
      actualIsActive: debugAccount?.isActive,
      isActiveType: typeof debugAccount?.isActive,
      statusMatches: debugAccount?.status === "connected",
      activeMatches: debugAccount?.isActive === true,
    });

    const account = await WhatsAppAccount.findOne({
      _id: accountId,
      status: "connected",
      isActive: true,
    });

    if (!account) {
      res.status(404).json({
        success: false,
        message: "Connected WhatsApp account not found.",
      });
      return;
    }

    // Super Admin may manage accounts across organizations.
    // The organization is always derived from the stored account.
    const organizationId = account.organization.toString();

    // Best-effort capture for the existing Super Admin test workflow.
    // Do not change its send authorization or error handling.
    let templateText: string | undefined;
    try {
      templateText = await validateCampaignTemplate({
        accountId, organizationId, templateName, languageCode,
        templateVariables: [], headerTextVariables: [], headerImageUrl: "",
      });
    } catch {
      // Older accounts may not have template listing permission.
    }
    // Create the outgoing record before contacting Meta.
    const message = await WhatsAppMessage.create({
      organization: account.organization,
      whatsAppAccount: account._id,
      recipient,
      templateName,
      templateLanguage: languageCode,
      textBody: templateText,
      status: "queued",
    });

    try {
      const metaMessageId = await sendWhatsAppTemplate({
        accountId,
        organizationId,
        recipient,
        templateName,
        languageCode,
      });

      message.metaMessageId = metaMessageId;
      await message.save();

      res.status(200).json({
        success: true,
        message: "WhatsApp message accepted by Meta.",
        data: {
          id: message.id,
          metaMessageId,
          status: message.status,
        },
      });
    } catch (error) {
      message.status = "failed";
      message.failureReason =
        error instanceof Error
          ? error.message
          : "Unable to send WhatsApp message.";
      message.statusUpdatedAt = new Date();

      await message.save();

      console.error("[WHATSAPP SEND FAILED]", {
        messageId: message.id,
        error: message.failureReason,
      });

      res.status(502).json({
        success: false,
        message: "Unable to send WhatsApp message.",
      });
    }
  } catch (error) {
    console.error(
      "[WHATSAPP MESSAGE CONTROLLER ERROR]",
      error instanceof Error ? error.name : "Unknown error",
    );

    res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
}
