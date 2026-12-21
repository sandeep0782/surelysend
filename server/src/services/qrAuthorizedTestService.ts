import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import { OrganizationQrSettings } from "../models/OrganizationQrSettings.js";

export const qrConsentFilter = (now: Date): Record<string, any> => ({
  optedIn: true,
  isActive: true,
  consentStatus: { $ne: "opted_out" },
  optInSource: { $exists: true, $nin: ["", null] },
  $or: [
    { optedInAt: { $type: "date", $lte: now } },
    {
      optInSource: "admin_verified_existing_consent",
      consentStatus: "opted_in",
      consentApprovedAt: { $type: "date", $lte: now },
    },
  ],
});

export const qrRecipientConsentFilter = (now: Date): Record<string, any> => ({
  optedIn: true,
  optInSource: { $exists: true, $nin: ["", null] },
  $or: [
    { optedInAt: { $type: "date", $lte: now } },
    {
      optInSource: "admin_verified_existing_consent",
      consentApprovedAt: { $type: "date", $lte: now },
    },
  ],
});

export async function getAuthorizedQrTestPhone(
  organizationId: string,
): Promise<string | null> {
  const settings = await OrganizationQrSettings.findOne({
    organization: organizationId,
  }).select("authorizedTestContact").lean();

  if (!settings?.authorizedTestContact) return null;

  const contact = await Contact.findOne({
    _id: settings.authorizedTestContact,
    organization: organizationId,
    ...qrConsentFilter(new Date()),
  }).lean();

  if (!contact || !contact.optInSource?.trim()) return null;

  const phone = contact.phoneNumber.replace(/\D/g, "");

  if (!/^[1-9][0-9]{7,14}$/.test(phone)) return null;

  const suppressed = await WhatsAppSuppression.exists({
    organization: organizationId,
    phoneNumber: contact.phoneNumber,
  });

  return suppressed ? null : phone;
}
