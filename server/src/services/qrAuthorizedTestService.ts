import { activeContactPermissionFilter, recordedPermissionFilter } from "./contactPermissionEvidence";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import { OrganizationQrSettings } from "../models/OrganizationQrSettings.js";

export const qrConsentFilter = activeContactPermissionFilter;

export const qrRecipientConsentFilter = recordedPermissionFilter;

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
