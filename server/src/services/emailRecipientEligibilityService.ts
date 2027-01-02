
import type { ClientSession } from "mongoose";
import Contact from "../models/Contact.js";

import {
  EmailAudienceContact,
  EmailSuppression,
} from "../models/EmailCampaignModels.js";

export async function isEmailRecipientEligible(row: any, session?: ClientSession) {
  if (
    !row ||
    !/^[a-f0-9]{24}$/i.test(String(row.organization)) ||
    typeof row.email !== "string" ||
    row.email !== row.email.trim().toLowerCase() ||
    row.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)
  ) return false;

  if (Boolean(row.contact) === Boolean(row.audienceContact)) return false;

  const reference = row.contact || row.audienceContact;

  if (!/^[a-f0-9]{24}$/i.test(String(reference))) return false;

  if (await EmailSuppression.exists({
    organization: row.organization,
    email: row.email,
  }).session(session ?? null)) return false;

  if (row.contact) {
    return Boolean(await Contact.exists({
      _id: row.contact,
      organization: row.organization,
      email: row.email,
      isActive: true,
      emailOptedIn: true,
      consentStatus: { $ne: "opted_out" },
    }).session(session ?? null));
  }

  return Boolean(await EmailAudienceContact.exists({
    _id: row.audienceContact,
    organization: row.organization,
    email: row.email,
    isActive: true,
      emailOptedIn: true,
  }).session(session ?? null));
}
