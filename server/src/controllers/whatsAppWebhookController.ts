import {
  processCommunicationOptOutReply,
} from "../services/communicationPreferenceService.js";

import {
  detectCommunicationOptOut,
} from "../services/communicationOptOutDetectionService.js";

import Contact from "../models/Contact";
import type { Request, Response } from "express";
import { Types } from "mongoose";
import { createHmac, timingSafeEqual } from "node:crypto";

import WhatsAppAccount from "../models/WhatsAppAccount";
import MetaAppConnection from "../models/MetaAppConnection";
import {
  decryptMetaAppSecret,
  metaSecretContext,
  verifyWebhookVerifyToken,
} from "../services/metaCredentialService";
import { Organization } from "../models/Organization";
import { createHash } from "node:crypto";
import WhatsAppWebhookEvent from "../models/WhatsAppWebhookEvent";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import CampaignRecipient from "../models/CampaignRecipient";

import { syncWhatsAppDeliveryStatus } from "../services/whatsAppStatusService";
import WhatsAppMessage from "../models/WhatsAppMessage";
interface WebhookMessage {
  id?: string;
  type?: string;
  from?: string;
  text?: { body?: string };
  timestamp?: string;
  [key: string]: unknown;
}

interface WebhookStatus {
  id?: string;
  status?: string;
  timestamp?: string;
  errors?: Array<{
    title?: string;
    message?: string;
    code?: number;
  }>;
  [key: string]: unknown;
}

interface WebhookValue {
  metadata?: {
    phone_number_id?: string;
    display_phone_number?: string;
  };
  messages?: WebhookMessage[];
  statuses?: WebhookStatus[];
}

interface WebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: WebhookValue;
    }>;
  }>;
}

const STOP_KEYWORDS = new Set(["STOP", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]);

function verifySignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string | undefined,
): boolean {

  if (!secret || !signatureHeader?.startsWith("sha256=")) {
    return false;
  }

  const receivedHex = signatureHeader.slice(7);

  if (!/^[a-fA-F0-9]{64}$/.test(receivedHex)) {
    return false;
  }

  const expected = createHmac("sha256", secret).update(rawBody).digest();

  const received = Buffer.from(receivedHex, "hex");

  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

export function verifyWhatsAppWebhook(req: Request, res: Response): void {
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN;

  if (
    expected &&
    req.query["hub.mode"] === "subscribe" &&
    req.query["hub.verify_token"] === expected &&
    typeof req.query["hub.challenge"] === "string"
  ) {
    res.status(200).type("text/plain").send(req.query["hub.challenge"]);
    return;
  }

  res.status(403).json({
    success: false,
    message: "Webhook verification failed",
  });
}

export async function verifyMetaAppWebhook(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const webhookKey = req.params.webhookKey;
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (
      typeof webhookKey !== "string" ||
      !/^[a-f0-9]{48}$/.test(webhookKey) ||
      req.query["hub.mode"] !== "subscribe" ||
      typeof token !== "string" ||
      typeof challenge !== "string"
    ) {
      res.sendStatus(403);
      return;
    }

    const connection = await MetaAppConnection.findOne({
      webhookKey,
      isActive: true,
    }).select("+webhookVerifyTokenHash");

    if (
      !connection ||
      !verifyWebhookVerifyToken(
        token,
        connection.webhookVerifyTokenHash,
      )
    ) {
      res.sendStatus(403);
      return;
    }

    const organization = await Organization.exists({
      _id: connection.organization,
      status: "active",
    });

    if (!organization) {
      res.sendStatus(403);
      return;
    }

    const result = await MetaAppConnection.updateOne(
      {
        _id: connection._id,
        isActive: true,
        webhookVerifyTokenHash:
          connection.webhookVerifyTokenHash,
      },
      {
        $set: {
          status: "verified",
          webhookVerifiedAt: new Date(),
        },
      },
    );

    if (result.matchedCount !== 1) {
      res.sendStatus(403);
      return;
    }

    res.status(200).type("text/plain").send(challenge);
  } catch {
    console.error("[META APP WEBHOOK VERIFY FAILED]");
    res.sendStatus(500);
  }
}

async function processStoredEvent(eventId: string): Promise<boolean> {
  // Claim only pending/failed events.
  // Existing "processing" events require separate
  // stale-lock recovery, not concurrent execution.
  const event = await WhatsAppWebhookEvent.findOneAndUpdate(
    {
      _id: eventId,
      processed: false,
      $or: [
        { processingStatus: "pending" },
        { processingStatus: "failed" },
        { processingStatus: { $exists: false } },
      ],
    },
    {
      $set: {
        processingStatus: "processing",
        processingLockedAt: new Date(),
        processingError: "",
      },
      $inc: {
        processingAttempts: 1,
      },
    },
    { returnDocument: "after" },
  );

  if (!event) {
    return false;
  }

  try {
    if (event.eventType === "message") {
      const message = event.payload as WebhookMessage;

      // Store incoming WhatsApp messages for the Inbox.
      if (!event.organization || !event.whatsAppAccount) {
        throw new Error("Webhook account or organization missing");
      }

      if (message.id && message.from) {
        const phoneNumber = message.from.trim();

        if (/^[1-9]\d{7,14}$/.test(phoneNumber)) {
          const supportedTypes = [
            "text",
            "image",
            "video",
            "audio",
            "document",
            "interactive",
            "location",
            "contacts",
          ] as const;

          const messageType =
            supportedTypes.find((type) => type === message.type) ?? "unknown";

          const content = message as Record<string, any>;

          const textBody =
            message.type === "text"
              ? message.text?.body
              : message.type === "interactive"
                ? (content.interactive?.button_reply?.title ??
                  content.interactive?.list_reply?.title)
                : message.type === "button"
                  ? content.button?.text
                  : typeof content[message.type || ""]?.caption === "string"
                    ? content[message.type || ""].caption
                    : undefined;

          const media = content[message.type || ""] as
            | Record<string, unknown>
            | undefined;

          const timestampSeconds = Number(message.timestamp);

          const receivedAt =
            Number.isFinite(timestampSeconds) &&
            timestampSeconds > 0 &&
            timestampSeconds < 8640000000000
              ? new Date(timestampSeconds * 1000)
              : new Date();

          await WhatsAppMessage.updateOne(
            {
              whatsAppAccount: event.whatsAppAccount,
              metaMessageId: message.id,
            },
            {
              $setOnInsert: {
                organization: event.organization,
                whatsAppAccount: event.whatsAppAccount,
                recipient: phoneNumber,
                sender: phoneNumber,
                contactWaId: phoneNumber,
                metaMessageId: message.id,
                direction: "incoming",
                messageType,
                textBody,
                receivedAt,
                status: "delivered",
                statusUpdatedAt: receivedAt,
                mediaId: typeof media?.id === "string" ? media.id : undefined,
                mediaMimeType:
                  typeof media?.mime_type === "string"
                    ? media.mime_type
                    : undefined,
                mediaFilename:
                  typeof media?.filename === "string"
                    ? media.filename
                    : undefined,
              },
            },
            { upsert: true },
          );
        }
      }

      // Process only authenticated inbound customer messages.
      // Delivery reports and outgoing messages do not enter this path.
      const replyContent = message as Record<string, any>;

      const customerReply =
        message.type === "text"
          ? message.text?.body
          : message.type === "interactive"
            ? (
              replyContent.interactive?.button_reply?.title ??
              replyContent.interactive?.list_reply?.title
            )
            : message.type === "button"
              ? replyContent.button?.text
              : undefined;

      let whatsappOptedOut = false;

      if (
        event.organization &&
        message.id &&
        message.from &&
        /^[1-9]\d{7,14}$/.test(message.from) &&
        typeof customerReply === "string" &&
        customerReply.trim()
      ) {
        const decision = detectCommunicationOptOut(
          customerReply,
          "whatsapp"
        );

        // Retain support for existing exact STOP keywords.
        // Explicit multi-channel requests use the new detector.
        const normalizedReply =
          decision.action !== "unsubscribe" &&
          STOP_KEYWORDS.has(customerReply.trim().toUpperCase())
            ? "STOP"
            : customerReply;

        const result = await processCommunicationOptOutReply({
          organizationId: String(event.organization),
          channel: "whatsapp",
          address: message.from,
          messageId: message.id,
          reply: normalizedReply,
        });

        if (result.action !== "none") {
          whatsappOptedOut = Boolean(
            await WhatsAppSuppression.exists({
              organization: event.organization,
              phoneNumber: message.from,
            })
          );
        }
      }

      // Preserve existing campaign-recipient revocation.
      // Do not revoke master contact permission for other channels.
      if (whatsappOptedOut) {
        await CampaignRecipient.updateMany(
          {
            organization: event.organization,
            phoneNumber: message.from,
          },
          {
            $set: {
              optedIn: false,
            },
          },
        );

        console.info("[WHATSAPP OPT-OUT]", {
          organizationId: String(event.organization),
          phoneNumber: message.from,
        });
      }
    }

    if (event.eventType === "status") {
      if (!event.whatsAppAccount) {
        throw new Error("Webhook WhatsApp account missing");
      }

      const status = event.payload as WebhookStatus;

      console.log("[META DELIVERY WEBHOOK]", {
        accountId: String(event.whatsAppAccount),
        metaMessageId: status.id,
        status: status.status,
        timestamp: status.timestamp,
        errors: status.errors?.map((error) => ({
          code: error.code,
          title: error.title,
          message: error.message,
        })),
      });

      if (status.id && status.status) {
        await syncWhatsAppDeliveryStatus(String(event.whatsAppAccount), {
          id: status.id,
          status: status.status,
          timestamp: status.timestamp,
          errors: status.errors,
        });
      }
    }

    await WhatsAppWebhookEvent.updateOne(
      {
        _id: event._id,
        processingStatus: "processing",
      },
      {
        $set: {
          processed: true,
          processingStatus: "processed",
          processedAt: new Date(),
          processingLockedAt: null,
          processingError: "",
        },
      },
    );

    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    await WhatsAppWebhookEvent.updateOne(
      {
        _id: event._id,
        processingStatus: "processing",
      },
      {
        $set: {
          processingStatus: "failed",
          processingLockedAt: null,
          processingError: message,
        },
      },
    );

    console.error("[WEBHOOK EVENT FAILED]", {
      eventId: String(event._id),
      error: message,
    });

    throw error;
  }
}

export async function receiveWhatsAppWebhook(
  req: Request,
  res: Response,
): Promise<void> {
  const rawBody = req.body;

  if (!Buffer.isBuffer(rawBody)) {
    res.status(400).json({
      success: false,
      message: "Invalid webhook request body",
    });
    return;
  }

  const webhookKey = req.params.webhookKey;
  let appSecret: string | undefined;

  let appScope: {
    metaAppConnection: Types.ObjectId | null;
    organization?: Types.ObjectId;
  } = {
    metaAppConnection: null,
  };

  try {
    if (webhookKey !== undefined) {
      if (
        typeof webhookKey !== "string" ||
        !/^[a-f0-9]{48}$/.test(webhookKey)
      ) {
        res.sendStatus(403);
        return;
      }

      const connection = await MetaAppConnection.findOne({
        webhookKey,
        isActive: true,
      }).select(
        "+appSecretEncrypted +appSecretIv +appSecretAuthTag",
      );

      if (!connection) {
        res.sendStatus(403);
        return;
      }

      const organization = await Organization.exists({
        _id: connection.organization,
        status: "active",
      });

      if (!organization) {
        res.sendStatus(403);
        return;
      }

      appSecret = decryptMetaAppSecret(
        {
          appSecretEncrypted: connection.appSecretEncrypted,
          appSecretIv: connection.appSecretIv,
          appSecretAuthTag: connection.appSecretAuthTag,
        },
        metaSecretContext(
          String(connection.organization),
          connection.metaAppId,
          connection.webhookKey,
        ),
      );

      appScope = {
        metaAppConnection: connection._id,
        organization: connection.organization,
      };
    } else {
      // Legacy accounts only, during migration.
      appSecret = process.env.META_APP_SECRET;
    }
  } catch {
    console.error("[WEBHOOK CREDENTIAL RESOLUTION FAILED]");
    res.sendStatus(500);
    return;
  }

  if (
    !verifySignature(
      rawBody,
      req.header("x-hub-signature-256"),
      appSecret,
    )
  ) {
    res.status(401).json({
      success: false,
      message: "Invalid webhook signature",
    });
    return;
  }

  let payload: WebhookPayload;

  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
    return;
  }

  if (
    payload.object !== "whatsapp_business_account" ||
    !Array.isArray(payload.entry)
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid WhatsApp webhook payload",
    });
    return;
  }

  try {
    let saved = 0;
    let duplicates = 0;
    let processed = 0;
    let unknownAccounts = 0;

    for (const entry of payload.entry) {
      for (const change of entry.changes || []) {
        if (change.field !== "messages" || !change.value) {
          continue;
        }

        const value = change.value;
        const phoneNumberId = value.metadata?.phone_number_id;
        const wabaId = entry.id;

        if (!phoneNumberId || !wabaId) {
          unknownAccounts++;
          continue;
        }

        if (
          typeof phoneNumberId !== "string" ||
          typeof wabaId !== "string" ||
          !/^\d+$/.test(phoneNumberId) ||
          !/^\d+$/.test(wabaId)
        ) {
          unknownAccounts++;
          continue;
        }

        const account = await WhatsAppAccount.findOne({
          phoneNumberId,
          wabaId,
          isActive: true,
          ...appScope,
        }).lean();

        if (!account) {
          unknownAccounts++;
          continue;
        }

        const events: Array<{
          eventType: "message" | "status";
          eventId: string;
          status?: string;
          messageType?: string;
          payload: Record<string, unknown>;
        }> = [];

        for (const message of value.messages || []) {
          if (!message.id) continue;

          events.push({
            eventType: "message",
            eventId: message.id,
            messageType: message.type,
            payload: message,
          });
        }

        for (const status of value.statuses || []) {
          if (!status.id || !status.status) continue;

          events.push({
            eventType: "status",
            eventId: status.id,
            status: status.status,
            payload: status,
          });
        }

        for (const event of events) {
          const eventTimestamp =
            typeof event.payload.timestamp === "string"
              ? event.payload.timestamp
              : "";

          const deduplicationHasher = webhookKey
            ? createHash("sha256")
            : createHmac("sha256", appSecret!);

          const deduplicationKey = deduplicationHasher
            .update(
              JSON.stringify({
                accountId: String(account._id),
                type: event.eventType,
                eventId: event.eventId,
                status: event.status || "",
                timestamp: eventTimestamp,
              }),
            )
            .digest("hex");

          const filter = {
            whatsAppAccount: account._id,
            eventType: event.eventType,
            eventId: deduplicationKey,
          };

          await WhatsAppWebhookEvent.updateOne(
            filter,
            {
              $setOnInsert: {
                organization: account.organization,
                whatsAppAccount: account._id,
                wabaId,
                phoneNumberId,
                ...event,
                eventId: deduplicationKey,
                processed: false,
                processingStatus: "pending",
                processingAttempts: 0,
              },
            },
            { upsert: true },
          );

          const stored = await WhatsAppWebhookEvent.findOne(filter);

          if (!stored) {
            throw new Error("Webhook event persistence failed");
          }

          if (stored.processed) {
            duplicates++;
            continue;
          }

          saved++;

          if (await processStoredEvent(String(stored._id))) {
            processed++;
          }
        }
      }
    }

    console.info("[WHATSAPP WEBHOOK]", {
      saved,
      duplicates,
      processed,
      unknownAccounts,
    });

    res.status(200).json({ success: true });
  } catch (error) {
    console.error("[WEBHOOK PROCESSING ERROR]", error);

    // Meta may retry the webhook.
    // Persisted failed events can be retried safely.
    res.status(500).json({
      success: false,
      message: "Unable to process WhatsApp webhook",
    });
  }
}
