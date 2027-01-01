import { Types } from "mongoose";
import Contact from "../models/Contact";
import CampaignRecipient from "../models/CampaignRecipient";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import { checkContactEligibility } from "./contactEligibilityService";

export async function synchronizeCampaignConsent(
  organizationId: string,
  campaignId: string,
  recipientId: string,
  phoneNumber: string
): Promise<boolean> {

  if (
    !Types.ObjectId.isValid(organizationId) ||
    !Types.ObjectId.isValid(campaignId) ||
    !Types.ObjectId.isValid(recipientId)
  ) return false;

  const eligibility = await checkContactEligibility(
    organizationId,
    phoneNumber
  );

  if (!eligibility.eligible) return false;

  const organization = new Types.ObjectId(organizationId);

  const filter = {
    organization,
    phoneNumber,
  };

  const contact = await Contact.findOne({
    ...filter,
    isActive: true,
    optedIn: true,
    subscriptionEnabled: { $ne: false },
    optedOutAt: null,
    consentStatus: { $ne: "opted_out" },
  }).lean();

  if (!contact) return false;

  const source = contact.optInSource?.trim();
  const date = contact.optedInAt;

  if (
    !source ||
    source === "admin_verified_existing_consent" ||
    !(date instanceof Date) ||
    !Number.isFinite(date.getTime()) ||
    date > new Date()
  ) return false;

  if (await WhatsAppSuppression.exists(filter)) {
    return false;
  }

  const result = await CampaignRecipient.updateOne(
    {
      _id: new Types.ObjectId(recipientId),
      campaign: new Types.ObjectId(campaignId),
      ...filter,
      optedIn: true,
      $or: [
        { optedInAt: null },
        { optInSource: null },
        { optInSource: "" },
      ],
    },
    {
      $set: {
        optedInAt: date,
        optInSource: source,
      },
    },
    { runValidators: true }
  );

  return result.modifiedCount > 0;
}
