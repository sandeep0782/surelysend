
import mongoose, { Types } from "mongoose";
import { createHmac, timingSafeEqual } from "node:crypto";

import Contact from "../models/Contact.js";

import {
  EmailAudienceContact,
  EmailSuppression,
} from "../models/EmailCampaignModels.js";

export function emailUnsubscribeConfigured() {
  return /^[a-f0-9]{64}$/i.test(
    process.env.EMAIL_UNSUBSCRIBE_SIGNING_KEY || ""
  );
}

function signature(value: string) {
  if (!emailUnsubscribeConfigured()) {
    throw new Error("Email unsubscribe signing is not configured.");
  }

  return createHmac(
    "sha256",
    Buffer.from(process.env.EMAIL_UNSUBSCRIBE_SIGNING_KEY!, "hex")
  ).update("surelysend:unsubscribe:v1:" + value).digest("hex");
}

export function createEmailUnsubscribeUrl(
  organizationId: string,
  recipientId: string
) {
  const org = organizationId.toLowerCase();
  const recipient = recipientId.toLowerCase();

  if (
    !/^[a-f0-9]{24}$/.test(org) ||
    !/^[a-f0-9]{24}$/.test(recipient)
  ) {
    throw new Error("Invalid unsubscribe reference.");
  }

  const value = org + "." + recipient;
  const token = value + "." + signature(value);

  return "https://surelysend.com/api/email-unsubscribe/" + token;
}

export function verifyEmailUnsubscribeToken(token: string) {
  if (
    !emailUnsubscribeConfigured() ||
    !/^[a-f0-9]{24}\.[a-f0-9]{24}\.[a-f0-9]{64}$/.test(token)
  ) return null;

  const [org, recipient, supplied] = token.split(".");

  const expected = signature(org + "." + recipient);

  if (!timingSafeEqual(
    Buffer.from(expected, "hex"),
    Buffer.from(supplied, "hex")
  )) return null;

  return {
    organization: new Types.ObjectId(org),
    recipientId: new Types.ObjectId(recipient),
  };
}

export async function suppressEmailAddress(
  organization: Types.ObjectId,
  address: string,
  reason: "manual" | "unsubscribed" | "hard-bounce" | "complaint"
) {
  const email = address.trim().toLowerCase();

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error("Invalid email address.");
  }

  async function applySuppression() {
    await mongoose.connection.transaction(async session => {
      await EmailSuppression.updateOne(
        { organization, email },
        {
          $setOnInsert: {
            organization,
            email,
            reason,
            suppressedAt: new Date(),
          },
        },
        {
          session,
          upsert: true,
          runValidators: true,
        }
      );

      await Contact.updateMany(
        { organization, email },
        { $set: { emailOptedIn: false } },
        { session }
      );

      await EmailAudienceContact.updateMany(
        { organization, email },
        { $set: { emailOptedIn: false } },
        { session }
      );
    });
  }

  try {
    await applySuppression();
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) throw error;

    // A concurrent request may have inserted the same suppression.
    await applySuppression();
  }
}
