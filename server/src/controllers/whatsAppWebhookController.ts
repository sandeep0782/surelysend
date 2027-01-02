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


function isWebhookRecord(
  value: unknown
): value is Record<string, unknown> {
  return Boolean(value) &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function validWebhookPayload(
  payload: unknown
): payload is WebhookPayload & {
  entry: NonNullable<WebhookPayload["entry"]>;
} {
  if (
    !isWebhookRecord(payload) ||
    payload.object !== "whatsapp_business_account" ||
    !Array.isArray(payload.entry)
  ) return false;

  for (const entry of payload.entry) {
    if (!isWebhookRecord(entry)) return false;

    if (entry.changes === undefined) continue;
    if (!Array.isArray(entry.changes)) return false;

    for (const change of entry.changes) {
      if (!isWebhookRecord(change)) return false;
      if (change.field !== "messages") continue;
      if (!isWebhookRecord(change.value)) return false;

      for (const kind of ["messages", "statuses"]) {
        const items = change.value[kind];

        if (items === undefined) continue;
        if (!Array.isArray(items)) return false;

        for (const item of items) {
          if (!isWebhookRecord(item)) return false;

          for (const field of ["id", "from", "status", "type"]) {
            if (
              item[field] !== undefined &&
              typeof item[field] !== "string"
            ) return false;
          }

          if (
            item.errors !== undefined &&
            (
              !Array.isArray(item.errors) ||
              !item.errors.every(isWebhookRecord)
            )
          ) return false;
        }
      }
    }
  }

  return true;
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

const WEBHOOK_LOCK_TIMEOUT_MS = 5 * 60 * 1000;
const WEBHOOK_LOCK_RENEWAL_MS = 30000;
const WEBHOOK_MAX_ATTEMPTS = 10;

export async function processStoredEvent(eventId: string): Promise<boolean> {
  // Atomically claim pending, failed or expired events.
  const event = await WhatsAppWebhookEvent.findOneAndUpdate(
    {
      _id: eventId,
      processed: false,
      $and: [
        {
          $or: [
            { processingAttempts: { $lt: WEBHOOK_MAX_ATTEMPTS } },
            { processingAttempts: { $exists: false } },
          ],
        },
        {
          $or: [
            { processingStatus: "pending" },
            { processingStatus: "failed" },
            { processingStatus: { $exists: false } },
            {
              processingStatus: "processing",
              processingLockedAt: {
                $lte: new Date(Date.now() - WEBHOOK_LOCK_TIMEOUT_MS),
              },
            },
            {
              processingStatus: "processing",
              processingLockedAt: null,
              updatedAt: {
                $lte: new Date(Date.now() - WEBHOOK_LOCK_TIMEOUT_MS),
              },
            },
          ],
        },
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

  const ownership = {
    _id: event._id,
    processingStatus: "processing" as const,
    processingAttempts: event.processingAttempts,
    processed: false,
  };

  let lockLost = false;
  let renewing = false;

  const heartbeat = setInterval(() => {
    if (renewing || lockLost) return;

    renewing = true;

    void WhatsAppWebhookEvent.updateOne(
      ownership,
      { $set: { processingLockedAt: new Date() } },
    ).then(result => {
      if (result.matchedCount === 0) {
        lockLost = true;
      }
    }).catch(() => {
      console.warn("[WEBHOOK LOCK] Renewal failed", {
        eventId: String(event._id),
      });
    }).finally(() => {
      renewing = false;
    });
  }, WEBHOOK_LOCK_RENEWAL_MS);

  heartbeat.unref();

  try {
    if (
      event.eventType === "message" ||
      event.eventType === "status"
    ) {
      if (
        !event.organization ||
        !event.whatsAppAccount ||
        !await Organization.exists({
          _id: event.organization,
        }) ||
        !await WhatsAppAccount.exists({
          _id: event.whatsAppAccount,
          organization: event.organization,
          wabaId: event.wabaId,
          ...(event.phoneNumberId
            ? { phoneNumberId: event.phoneNumberId }
            : {}),
        })
      ) {
        throw new Error("WEBHOOK_ACCOUNT_SCOPE_INVALID");
      }
    }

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

        await processCommunicationOptOutReply({
          organizationId: String(event.organization),
          channel: "whatsapp",
          address: message.from,
          messageId: message.id,
          reply: normalizedReply,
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

    if (lockLost) {
      throw new Error("WEBHOOK_PROCESSING_LOCK_LOST");
    }

    const completion = await WhatsAppWebhookEvent.updateOne(
      ownership,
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

    return completion.matchedCount === 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    const historicalEvent =
      Date.now() - new Date(event.createdAt).getTime() >=
      24 * 60 * 60 * 1000;

    let failureStatus: "failed" | "unmatched" | "blocked" =
      message === "WEBHOOK_ACCOUNT_SCOPE_INVALID"
        ? "blocked"
        : "failed";

    if (
      historicalEvent &&
      event.eventType === "status" &&
      message.startsWith("WhatsApp message not found for Meta ID:")
    ) {
      failureStatus = "unmatched";
    }

    if (
      historicalEvent &&
      event.eventType === "message" &&
      message === "Organization not found."
    ) {
      failureStatus = "blocked";
    }

    await WhatsAppWebhookEvent.updateOne(
      ownership,
      {
        $set: {
          processingStatus: failureStatus,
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
  } finally {
    clearInterval(heartbeat);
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

  let payload: unknown;

  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
    return;
  }

  if (!validWebhookPayload(payload)) {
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
