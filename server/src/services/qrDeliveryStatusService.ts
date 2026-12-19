import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";
import WhatsAppQrConnection from "../models/WhatsAppQrConnection";

type DeliveryStatus = "delivered" | "read";

interface QrDeliveryEvent {
  sessionId: string;
  messageId: string;
  status: DeliveryStatus;
}

export async function syncQrDeliveryStatus(event: QrDeliveryEvent) {
  const { sessionId, messageId, status } = event;

  if (
    !sessionId ||
    !messageId ||
    !["delivered", "read"].includes(status)
  ) {
    throw new Error("Invalid QR delivery event");
  }

  const connection = await WhatsAppQrConnection.findOne({
    sessionKey: sessionId,
    isActive: true,
  }).select("+sessionKey");

  if (!connection) {
    throw new Error("QR connection not found");
  }

  const recipient = await CampaignRunRecipient.findOne({
    organization: connection.organization,
    metaMessageId: messageId,
    status: { $in: ["sent", "delivered", "read"] },
  });

  if (!recipient) {
    return { updated: false, reason: "Message not found or not eligible" };
  }

  const campaign = await Campaign.findOne({
    _id: recipient.campaign,
    organization: connection.organization,
    senderType: "qr-session",
    whatsAppQrConnection: connection._id,
  });

  if (!campaign) {
    return { updated: false, reason: "Campaign/session mismatch" };
  }

  const rank = { sent: 1, delivered: 2, read: 3 };
  const current = recipient.status as keyof typeof rank;

  if (rank[current] >= rank[status]) {
    return { updated: false, reason: "Already processed" };
  }

  const now = new Date();

  const result = await CampaignRunRecipient.updateOne(
    { _id: recipient._id, status: recipient.status },
    {
      $set: {
        status,
        ...(status === "delivered"
          ? { deliveredAt: now }
          : {
              readAt: now,
              deliveredAt: recipient.deliveredAt ?? now,
            }),
      },
    },
  );

  if (!result.modifiedCount) {
    return { updated: false, reason: "Concurrent update" };
  }

  const count = async (filter: Record<string, unknown>) => ({
    sentCount: await CampaignRunRecipient.countDocuments({
      ...filter,
      status: { $in: ["sent", "delivered", "read"] },
    }),
    deliveredCount: await CampaignRunRecipient.countDocuments({
      ...filter,
      status: { $in: ["delivered", "read"] },
    }),
    readCount: await CampaignRunRecipient.countDocuments({
      ...filter,
      status: "read",
    }),
  });

  await CampaignRun.updateOne(
    { _id: recipient.campaignRun },
    { $set: await count({ campaignRun: recipient.campaignRun }) },
  );

  await Campaign.updateOne(
    { _id: recipient.campaign },
    { $set: await count({ campaign: recipient.campaign }) },
  );

  console.log("[QR DELIVERY SYNCED]", {
    messageId,
    status,
  });

  return { updated: true, status };
}
