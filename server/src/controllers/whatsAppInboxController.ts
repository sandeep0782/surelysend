import type { Request, Response } from "express";
import mongoose from "mongoose";
import Contact from "../models/Contact";

import WhatsAppAccount from "../models/WhatsAppAccount";
import WhatsAppMessage from "../models/WhatsAppMessage";
import { sendWhatsAppText, WhatsAppSendError } from "../services/whatsAppMessageService";

const PHONE_REGEX = /^[1-9]\d{7,14}$/;

function getContact(req: Request): string | null {
  const value = req.params.contactWaId;
  const contact = Array.isArray(value) ? value[0] : value;

  return typeof contact === "string" &&
    PHONE_REGEX.test(contact)
    ? contact
    : null;
}

async function getAuthorizedAccount(req: Request) {
  const accountId = req.query.accountId;

  if (
    typeof accountId !== "string" ||
    !mongoose.isValidObjectId(accountId) ||
    !req.authUser
  ) {
    return null;
  }

  const filter: Record<string, unknown> = {
    _id: accountId,
    isActive: true,
  };

  if (req.authUser.role !== "super-admin") {
    if (!req.authUser.organizationId) return null;
    filter.organization = req.authUser.organizationId;
  }

  return WhatsAppAccount.findOne(filter).lean();
}

export async function listInboxConversations(
  req: Request,
  res: Response,
) {
  try {
    const account = await getAuthorizedAccount(req);

    if (!account) {
      res.status(404).json({
        success: false,
        message: "WhatsApp account not found or access denied.",
      });
      return;
    }

    const conversations = await WhatsAppMessage.aggregate([
      {
        $match: {
          organization: account.organization,
          whatsAppAccount: account._id,
        },
      },
      {
        $sort: {
          createdAt: -1,
          _id: -1,
        },
      },
      {
        $group: {
          _id: "$recipient",
          lastMessage: { $first: "$$ROOT" },
          messageCount: { $sum: 1 },
          receivedCount: { $sum: { $cond: [{ $eq: ["$direction", "incoming"] }, 1, 0] } },
          latestInboundAt: { $max: { $cond: [{ $eq: ["$direction", "incoming"] }, "$receivedAt", null] } },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$direction", "incoming"] },
                    {
                      $eq: [
                        { $ifNull: ["$agentReadAt", null] },
                        null,
                      ],
                    },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      ...(req.query.repliedOnly === "true" ? [{ $match: { receivedCount: { $gt: 0 } } }] : []),
      {
        $sort: {
          "lastMessage.createdAt": -1,
        },
      },
      { $limit: 100 },
      {
        $project: {
          _id: 0,
          contactWaId: "$_id",
          messageCount: 1,
          unreadCount: 1,
          latestInboundAt: 1,
          lastMessage: {
            _id: "$lastMessage._id",
            textBody: "$lastMessage.textBody",
            templateName: "$lastMessage.templateName",
            templateLanguage: "$lastMessage.templateLanguage",
            messageType: "$lastMessage.messageType",
            direction: "$lastMessage.direction",
            status: "$lastMessage.status",
            createdAt: "$lastMessage.createdAt",
          },
        },
      },
    ]);

    // Contact numbers and WhatsApp recipient IDs use canonical international digits.
    // Always resolve names within the authorized account's organization.
    const contacts = await Contact.find({
      organization: account.organization,
      phoneNumber: { $in: conversations.map(item => item.contactWaId) },
    }).select("phoneNumber name").lean();
    const names = new Map(contacts.map(contact => [contact.phoneNumber, contact.name?.trim()]));
    res.json({
      success: true,
      accountId: account._id,
      conversations: conversations.map(item => ({
        ...item,
        contactName: names.get(item.contactWaId) || undefined,
      })),
    });
  } catch (error) {
    console.error("[INBOX CONVERSATIONS]", error);
    res.status(500).json({
      success: false,
      message: "Unable to load conversations.",
    });
  }
}

export async function getInboxMessages(
  req: Request,
  res: Response,
) {
  try {
    const account = await getAuthorizedAccount(req);
    const contactWaId = getContact(req);

    if (!account || !contactWaId) {
      res.status(400).json({
        success: false,
        message: "Invalid account or contact.",
      });
      return;
    }

    const rawLimit = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
      : 50;

    const messages = await WhatsAppMessage.find({
      organization: account.organization,
      whatsAppAccount: account._id,
      recipient: contactWaId,
    })
      .select(
        "recipient sender direction messageType textBody " +
        "templateName templateLanguage status metaMessageId " +
        "receivedAt agentReadAt createdAt mediaMimeType mediaFilename",
      )
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean();

    res.json({
      success: true,
      contactWaId,
      messages: messages.reverse(),
    });
  } catch (error) {
    console.error("[INBOX MESSAGES]", error);
    res.status(500).json({
      success: false,
      message: "Unable to load messages.",
    });
  }
}

export async function markInboxConversationRead(
  req: Request,
  res: Response,
) {
  try {
    const account = await getAuthorizedAccount(req);
    const contactWaId = getContact(req);

    if (!account || !contactWaId) {
      res.status(400).json({
        success: false,
        message: "Invalid account or contact.",
      });
      return;
    }

    const result = await WhatsAppMessage.updateMany(
      {
        organization: account.organization,
        whatsAppAccount: account._id,
        recipient: contactWaId,
        direction: "incoming",
        agentReadAt: null,
      },
      {
        $set: {
          agentReadAt: new Date(),
        },
      },
    );

    res.json({
      success: true,
      updatedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("[INBOX MARK READ]", error);
    res.status(500).json({
      success: false,
      message: "Unable to mark conversation as read.",
    });
  }
}


export async function replyToInboxConversation(
  req: Request,
  res: Response,
) {
  try {
    const account = await getAuthorizedAccount(req);
    const contactWaId = getContact(req);

    if (!account || !contactWaId) {
      res.status(400).json({
        success: false,
        message: "Invalid WhatsApp account or contact.",
      });
      return;
    }

    if (account.status !== "connected") {
      res.status(409).json({
        success: false,
        message: "WhatsApp account is not connected.",
      });
      return;
    }

    const text = req.body?.text;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 4096
    ) {
      res.status(400).json({
        success: false,
        message: "Reply must contain 1 to 4096 characters.",
      });
      return;
    }

    // Check the last inbound customer message, not the last
    // outgoing message. Outgoing messages do not extend the window.
    const lastInbound = await WhatsAppMessage.findOne({
      organization: account.organization,
      whatsAppAccount: account._id,
      recipient: contactWaId,
      direction: "incoming",
      receivedAt: { $type: "date" },
    })
      .sort({ receivedAt: -1 })
      .select("receivedAt")
      .lean();

    const lastInboundTime = lastInbound?.receivedAt?.getTime();

    // Two-minute safety margin to avoid sending near expiry.
    const windowMs = 24 * 60 * 60 * 1000 - 2 * 60 * 1000;

    if (
      !lastInboundTime ||
      lastInboundTime > Date.now() ||
      Date.now() - lastInboundTime >= windowMs
    ) {
      res.status(409).json({
        success: false,
        code: "CUSTOMER_SERVICE_WINDOW_CLOSED",
        message:
          "The customer-service window is closed. Send an approved WhatsApp template instead.",
      });
      return;
    }

    const message = await WhatsAppMessage.create({
      organization: account.organization,
      whatsAppAccount: account._id,
      recipient: contactWaId,
      contactWaId,
      direction: "outgoing",
      messageType: "text",
      textBody: text.trim(),
      status: "sending",
      statusUpdatedAt: new Date(),
    });

    try {
      const metaMessageId = await sendWhatsAppText({
        accountId: String(account._id),
        organizationId: String(account.organization),
        recipient: contactWaId,
        text: text.trim(),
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

      // An uncertain outcome may already have reached Meta.
      // Never automatically retry it.
      message.status = uncertain ? "sending" : "failed";
      message.failureReason =
        error instanceof Error ? error.message : "Sending failed";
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
    console.error("[INBOX REPLY]", error);
    res.status(500).json({
      success: false,
      message: "Unable to process WhatsApp reply.",
    });
  }
}
