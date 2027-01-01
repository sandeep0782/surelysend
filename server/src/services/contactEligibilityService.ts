import { Types } from "mongoose";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";

export async function checkContactEligibility(
  organizationId: string,
  phoneNumber: string,
): Promise<{ eligible: boolean; reason: string }> {
  if (!Types.ObjectId.isValid(organizationId)) {
    return { eligible: false, reason: "INVALID_ORGANIZATION" };
  }

  const phone = phoneNumber.replace(/\D/g, "");

  if (!/^[1-9]\d{7,14}$/.test(phone)) {
    return { eligible: false, reason: "INVALID_PHONE" };
  }

  const filter = {
    organization: new Types.ObjectId(organizationId),
    phoneNumber: phone,
  };

  const suppressed = await WhatsAppSuppression.exists(filter);

  if (suppressed) {
    return { eligible: false, reason: "RECIPIENT_OPTED_OUT" };
  }

  const contact = await Contact.findOne(filter).lean();

  if (!contact) {
    return { eligible: false, reason: "CONTACT_NOT_FOUND" };
  }

  if (!contact.isActive) {
    return { eligible: false, reason: "CONTACT_INACTIVE" };
  }

  if (
    contact.subscriptionEnabled === false ||
    contact.consentStatus === "opted_out" ||
    contact.optedOutAt
  ) {
    return { eligible: false, reason: "RECIPIENT_OPTED_OUT" };
  }

  const now = new Date();

  const validDate = (value: Date | null | undefined) =>
    value instanceof Date &&
    Number.isFinite(value.getTime()) &&
    value <= now;

  const validConsent =
    contact.optedIn === true &&
    Boolean(contact.optInSource?.trim()) &&
    (
      validDate(contact.optedInAt) ||
      (
        contact.optInSource === "admin_verified_existing_consent" &&
        contact.consentStatus === "opted_in" &&
        validDate(contact.consentApprovedAt)
      )
    );

  if (!validConsent) {
    return { eligible: false, reason: "CONSENT_NOT_ESTABLISHED" };
  }

  return { eligible: true, reason: "" };
}
