import mongoose from "mongoose";

import WhatsAppMessage from "../models/WhatsAppMessage";
import CampaignRunRecipient from "../models/CampaignRunRecipient";
import CampaignRun from "../models/CampaignRun";
import Campaign from "../models/Campaign";

interface MetaStatus {
  id: string;
  status: string;
  timestamp?: string;
  errors?: Array<{
    title?: string;
    message?: string;
    code?: number;
  }>;
}

type DeliveryStatus = "sent" | "delivered" | "read" | "failed";

const ALLOWED_STATUSES: DeliveryStatus[] = [
  "sent",
  "delivered",
  "read",
  "failed",
];

const STATUS_RANK: Record<string, number> = {
  queued: 0,
  sending: 0,
  sent: 1,
  delivered: 2,
  read: 3,
};

export async function syncWhatsAppDeliveryStatus(
  accountId: string,
  status: MetaStatus,
): Promise<void> {
  if (!ALLOWED_STATUSES.includes(status.status as DeliveryStatus)) {
    return;
  }

  if (!status.id) {
    throw new Error("Meta message ID is required");
  }

  const newStatus = status.status as DeliveryStatus;

  const timestamp = status.timestamp
    ? new Date(Number(status.timestamp) * 1000)
    : new Date();

  if (Number.isNaN(timestamp.getTime())) {
    throw new Error("Invalid Meta status timestamp");
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // --------------------------------------------------
      // 1. Find WhatsApp message
      // --------------------------------------------------

      const message = await WhatsAppMessage.findOne({
        whatsAppAccount: accountId,
        metaMessageId: status.id,
        direction: { $ne: "incoming" },
      }).session(session);

      if (!message) {
        throw new Error(`WhatsApp message not found for Meta ID: ${status.id}`);
      }

      const currentStatus = message.status;

      // Ignore stale webhook events.
      if (message.statusUpdatedAt && timestamp < message.statusUpdatedAt) {
        console.log("[STALE WEBHOOK IGNORED]", {
          metaMessageId: status.id,
          currentStatus,
          incomingStatus: newStatus,
        });
        return;
      }

      // Terminal statuses cannot be overwritten.
      if (currentStatus === "read" || currentStatus === "failed") {
        return;
      }

      // Prevent backward transitions.
      if (
        newStatus !== "failed" &&
        (STATUS_RANK[currentStatus] ?? 0) >= (STATUS_RANK[newStatus] ?? 0)
      ) {
        return;
      }

      // A delivered message should not become failed.
      if (newStatus === "failed" && currentStatus === "delivered") {
        return;
      }

      // Ignore older events for the same status.
      // Higher delivery states are still allowed to advance.
      if (
        newStatus === currentStatus &&
        message.statusUpdatedAt &&
        timestamp <= message.statusUpdatedAt
      ) {
        return;
      }

      const metaError = status.errors?.[0];

      const metaErrorCode =
        typeof metaError?.code === "number"
          ? metaError.code
          : undefined;

      const metaErrorSubcode =
        typeof (metaError as (typeof metaError & {
          error_subcode?: number;
        }))?.error_subcode === "number"
          ? (metaError as { error_subcode?: number }).error_subcode
          : undefined;

      const metaErrorDescription =
        metaError?.message ||
        metaError?.title ||
        "Meta delivery failed";

      const failureReason =
        metaErrorCode === 131042
          ? `Payment/Billing Issue (Meta ${metaErrorCode}): ${metaErrorDescription}`
          : metaErrorCode !== undefined
            ? `Meta ${metaErrorCode}: ${metaErrorDescription}`
            : metaErrorDescription;

      // --------------------------------------------------
      // 2. Update WhatsApp message
      // --------------------------------------------------

      await WhatsAppMessage.updateOne(
        { _id: message._id },
        {
          $set: {
            status: newStatus,
            statusUpdatedAt: timestamp,
            ...(newStatus === "failed"
              ? {
                  failureReason,
                  ...(metaErrorCode !== undefined ? { metaErrorCode } : {}),
                  ...(metaErrorSubcode !== undefined
                    ? { metaErrorSubcode }
                    : {}),
                }
              : {}),
          },
        },
        { session },
      );

      // Standalone WhatsApp messages have no campaign run.
      if (!message.campaignRun) {
        return;
      }

      if (!message.campaign) {
        throw new Error(`Campaign reference missing for Meta ID: ${status.id}`);
      }

      // --------------------------------------------------
      // 3. Find campaign run recipient
      // --------------------------------------------------

      const recipient = await CampaignRunRecipient.findOne({
        organization: message.organization,
        campaign: message.campaign,
        campaignRun: message.campaignRun,
        metaMessageId: status.id,
      }).session(session);

      if (!recipient) {
        throw new Error(
          `Campaign recipient not found for Meta ID: ${status.id}`,
        );
      }

      // --------------------------------------------------
      // 4. Update recipient delivery status
      // --------------------------------------------------

      const recipientUpdate: Record<string, unknown> = {
        status: newStatus,
      };

      if (newStatus === "delivered") {
        recipientUpdate.deliveredAt = timestamp;
      }

      if (newStatus === "read") {
        recipientUpdate.readAt = timestamp;
        recipientUpdate.deliveredAt = recipient.deliveredAt ?? timestamp;
      }

      if (newStatus === "failed") {
        recipientUpdate.failureReason = failureReason;
      }

      await CampaignRunRecipient.updateOne(
        { _id: recipient._id },
        {
          $set: recipientUpdate,
        },
        { session },
      );

      // --------------------------------------------------
      // 5. Recalculate campaign run counters
      // IMPORTANT: No Promise.all inside transaction
      // --------------------------------------------------

      const sentCount = await CampaignRunRecipient.countDocuments({
        organization: message.organization,
        campaign: message.campaign,
        campaignRun: message.campaignRun,
        status: {
          $in: ["sent", "delivered", "read"],
        },
      }).session(session);

      const deliveredCount = await CampaignRunRecipient.countDocuments({
        organization: message.organization,
        campaign: message.campaign,
        campaignRun: message.campaignRun,
        status: {
          $in: ["delivered", "read"],
        },
      }).session(session);

      const readCount = await CampaignRunRecipient.countDocuments({
        organization: message.organization,
        campaign: message.campaign,
        campaignRun: message.campaignRun,
        status: "read",
      }).session(session);

      const failedCount = await CampaignRunRecipient.countDocuments({
        organization: message.organization,
        campaign: message.campaign,
        campaignRun: message.campaignRun,
        status: "failed",
      }).session(session);

      await CampaignRun.updateOne(
        {
          _id: message.campaignRun,
          organization: message.organization,
          campaign: message.campaign,
        },
        {
          $set: {
            sentCount,
            deliveredCount,
            readCount,
            failedCount,
          },
        },
        { session },
      );

      // --------------------------------------------------
      // 6. Recalculate campaign counters across all runs
      // --------------------------------------------------

      const campaignSent = await CampaignRunRecipient.countDocuments({
        organization: message.organization,
        campaign: message.campaign,
        status: {
          $in: ["sent", "delivered", "read"],
        },
      }).session(session);

      const campaignDelivered = await CampaignRunRecipient.countDocuments({
        organization: message.organization,
        campaign: message.campaign,
        status: {
          $in: ["delivered", "read"],
        },
      }).session(session);

      const campaignRead = await CampaignRunRecipient.countDocuments({
        organization: message.organization,
        campaign: message.campaign,
        status: "read",
      }).session(session);

      const campaignFailed = await CampaignRunRecipient.countDocuments({
        organization: message.organization,
        campaign: message.campaign,
        status: "failed",
      }).session(session);

      await Campaign.updateOne(
        {
          _id: message.campaign,
          organization: message.organization,
        },
        {
          $set: {
            sentCount: campaignSent,
            deliveredCount: campaignDelivered,
            readCount: campaignRead,
            failedCount: campaignFailed,
          },
        },
        { session },
      );

      console.info("[WHATSAPP DELIVERY STATUS SYNCED]", {
        metaMessageId: status.id,
        status: newStatus,
        runCounters: {
          sentCount,
          deliveredCount,
          readCount,
          failedCount,
        },
        campaignCounters: {
          sentCount: campaignSent,
          deliveredCount: campaignDelivered,
          readCount: campaignRead,
          failedCount: campaignFailed,
        },
      });
    });
  } finally {
    await session.endSession();
  }
}
