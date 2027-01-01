import CampaignRecipient from "../models/CampaignRecipient";
import { Types } from "mongoose";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";

export async function optOutContact(
  organizationId: string,
  phoneNumber: string,
  reason = "recipient_opted_out",
  source = "whatsapp_inbound",
) {
  if (!Types.ObjectId.isValid(organizationId)) {
    throw new Error("Invalid organization ID");
  }

  const phone = phoneNumber.replace(/\D/g, "");

  if (!/^[1-9]\d{7,14}$/.test(phone)) {
    throw new Error("Invalid phone number");
  }

  const filter = {
    organization: new Types.ObjectId(organizationId),
    phoneNumber: phone,
  };

  const now = new Date();

  const suppression = await WhatsAppSuppression.findOneAndUpdate(
    filter,
    {
      $setOnInsert: {
        reason: reason.slice(0, 250),
        source: source.slice(0, 100),
      },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
    },
  );

  await Contact.updateMany(
    filter,
    {
      $set: {
        // WhatsApp-specific subscription status.
        // Preserve shared email and voice permissions.
        subscriptionEnabled: false,
        optedOutAt: suppression?.createdAt ?? now,
        optOutReason: suppression?.reason ?? reason,
        optOutSource: suppression?.source ?? source,
      },
    },
  );


  // SYNCHRONIZE CAMPAIGN RECIPIENT OPT-OUT
  await CampaignRecipient.updateMany(
    filter,
    {
      $set: {
        optedIn: false,
      },
    },
  );

  return {
    success: true,
    phoneNumber: phone,
    status: "opted_out",
  };
}

export function isOptOutMessage(message: string): boolean {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ");

  return [
    "stop",
    "unsubscribe",
    "opt out",
    "remove me",
    "don't send messages",
    "do not send messages",
    "please stop",
    "मैसेज मत भेजो",
    "મેસેજ મોકલશો નહીં",
  ].includes(text);
}
