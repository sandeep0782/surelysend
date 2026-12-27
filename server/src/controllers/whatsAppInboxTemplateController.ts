import type { Request, Response } from "express";
import mongoose from "mongoose";

import WhatsAppAccount from "../models/WhatsAppAccount";
import WhatsAppMessage from "../models/WhatsAppMessage";
import WhatsAppSuppression from "../models/WhatsAppSuppression";

import {
  sendWhatsAppTemplate,
  WhatsAppSendError,
} from "../services/whatsAppMessageService";

import { validateCampaignTemplate } from "../services/whatsAppTemplateValidationService";

export async function sendInboxTemplate(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const accountId = req.query.accountId;
    const contactWaId = req.params.contactWaId;

    if (
      typeof accountId !== "string" ||
      !mongoose.isValidObjectId(accountId) ||
      typeof contactWaId !== "string" ||
      !/^[1-9]\d{7,14}$/.test(contactWaId)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid account or recipient.",
      });
      return;
    }

    const authUser = req.authUser;

    if (!authUser) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const filter: Record<string, unknown> = {
      _id: accountId,
      status: "connected",
      isActive: true,
    };

    if (authUser.role !== "super-admin") {
      if (!authUser.organizationId) {
        res.status(403).json({
          success: false,
          message: "Organization access required.",
        });
        return;
      }

      filter.organization = authUser.organizationId;
    }

    const account = await WhatsAppAccount.findOne(filter);

    if (!account) {
      res.status(404).json({
        success: false,
        message: "Connected WhatsApp account not found.",
      });
      return;
    }


    // Only allow sending templates to an existing Inbox conversation.
    const existingConversation = await WhatsAppMessage.exists({
      organization: account.organization,
      whatsAppAccount: account._id,
      recipient: contactWaId,
    });

    if (!existingConversation) {
      res.status(404).json({
        success: false,
        message: "Inbox conversation not found.",
      });
      return;
    }

    const {
      templateName,
      languageCode,
      templateVariables = [],
      headerTextVariables = [],
      headerImageUrl = "",
    } = req.body ?? {};

    if (
      typeof templateName !== "string" ||
      !/^[a-z0-9_]+$/.test(templateName) ||
      typeof languageCode !== "string" ||
      !/^[a-zA-Z_]{2,15}$/.test(languageCode) ||
      !Array.isArray(templateVariables) ||
      !Array.isArray(headerTextVariables) ||
      templateVariables.length > 20 ||
      headerTextVariables.length > 20 ||
      !templateVariables.every(
        (value: unknown) =>
          typeof value === "string" &&
          value.trim().length > 0 &&
          value.length <= 1024,
      ) ||
      !headerTextVariables.every(
        (value: unknown) =>
          typeof value === "string" &&
          value.trim().length > 0 &&
          value.length <= 1024,
      ) ||
      typeof headerImageUrl !== "string" ||
      headerImageUrl.length > 2048
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid template parameters.",
      });
      return;
    }

    const suppressed = await WhatsAppSuppression.exists({
      organization: account.organization,
      phoneNumber: contactWaId,
    });

    if (suppressed) {
      res.status(409).json({
        success: false,
        message: "This contact has opted out of WhatsApp messaging.",
      });
      return;
    }

    let templateText: string;
    try {
      templateText = await validateCampaignTemplate({
        organizationId: String(account.organization),
        accountId: String(account._id),
        templateName,
        languageCode,
        templateVariables,
        headerTextVariables,
        headerImageUrl,
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Template validation failed.",
      });
      return;
    }

    const message = await WhatsAppMessage.create({
      organization: account.organization,
      whatsAppAccount: account._id,
      recipient: contactWaId,
      contactWaId,
      direction: "outgoing",
      messageType: "template",
      templateName,
      templateLanguage: languageCode,
      textBody: templateText,
      status: "sending",
      statusUpdatedAt: new Date(),
    });

    try {
      const metaMessageId = await sendWhatsAppTemplate({
        accountId: String(account._id),
        organizationId: String(account.organization),
        recipient: contactWaId,
        templateName,
        languageCode,
        templateVariables,
        headerTextVariables,
        headerImageUrl,
      });

      message.metaMessageId = metaMessageId;
      message.status = "sent";
      message.statusUpdatedAt = new Date();

      await message.save();

      res.status(201).json({
        success: true,
        message,
      });
    } catch (error) {
      const uncertain =
        error instanceof WhatsAppSendError &&
        error.outcome === "uncertain";

      message.status = uncertain ? "sending" : "failed";
      message.failureReason =
        error instanceof Error ? error.message : "Sending failed.";
      message.statusUpdatedAt = new Date();

      if (error instanceof WhatsAppSendError) {
        message.metaErrorCode = error.metaErrorCode;
        message.metaErrorSubcode = error.metaErrorSubcode;
      }

      await message.save();

      res.status(502).json({
        success: false,
        uncertain,
        message: uncertain
          ? "Sending outcome is unknown. Check delivery before retrying."
          : message.failureReason,
      });
    }
  } catch (error) {
    console.error("[INBOX TEMPLATE SEND]", error);

    res.status(500).json({
      success: false,
      message: "Unable to process Inbox template.",
    });
  }
}
