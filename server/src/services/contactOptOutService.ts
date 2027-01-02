import CampaignRunRecipient from "../models/CampaignRunRecipient";
import CampaignRecipient from "../models/CampaignRecipient";
import { Types } from "mongoose";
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
      returnDocument: "after",
      runValidators: true,
    },
  );

  // WhatsApp-specific unsubscribe is stored in
  // WhatsAppSuppression. Shared contact permissions
  // must remain unchanged for unrelated channels.

  await CampaignRecipient.updateMany(
    {
      ...filter,
      status: { $in: ["pending", "queued"] },
    },
    {
      $set: {
        status: "skipped",
        failureReason: "RECIPIENT_OPTED_OUT",
      },
    },
  );


  await CampaignRunRecipient.updateMany(
    {
      ...filter,
      status: { $in: ["pending", "queued"] },
    },
    {
      $set: {
        status: "skipped",
        failureReason: "RECIPIENT_OPTED_OUT",
      },
    },
  );

  return {
    success: true,
    phoneNumber: phone,
    status: "opted_out",
  };
}
