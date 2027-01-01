import { optOutContact } from "./contactOptOutService.js";
import { Types } from "mongoose";
import { createHash } from "node:crypto";

import Contact from "../models/Contact.js";
import { Organization } from "../models/Organization.js";
import WhatsAppSuppression from "../models/WhatsAppSuppression.js";
import { VoiceSuppression } from "../models/VoiceSuppression.js";
import {
  CommunicationPreferenceEvent,
} from "../models/CommunicationPreferenceEvent.js";

import {
  suppressEmailAddress,
} from "./emailUnsubscribeService.js";

import {
  detectCommunicationOptOut,
  type CommunicationChannel,
} from "./communicationOptOutDetectionService.js";

const channels: CommunicationChannel[] = [
  "whatsapp", "email", "voice",
];

function validEmail(value: string) {
  return value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validPhone(value: string) {
  return /^[1-9]\d{7,14}$/.test(value);
}

function normalizeAddress(
  channel: CommunicationChannel,
  address: string
) {
  const result = channel === "email"
    ? address.trim().toLowerCase()
    : address.trim().replace(/^\+/, "");

  if (
    channel === "email"
      ? !validEmail(result)
      : !validPhone(result)
  ) {
    throw new Error("Invalid communication address.");
  }

  return result;
}

/**
 * Resolve another communication address only when an
 * unambiguous association exists inside the organization.
 *
 * Never infer identity across organizations.
 * Never guess an email address or telephone number.
 */
async function resolveAddresses(
  organization: Types.ObjectId,
  channel: CommunicationChannel,
  address: string
) {
  let phone = "";
  let email = "";

  if (channel === "email") {
    email = address;

    const contacts = await Contact.find({
      organization,
      email,
    }).select("phoneNumber").limit(2).lean();

    if (
      contacts.length === 1 &&
      validPhone(contacts[0].phoneNumber)
    ) {
      phone = contacts[0].phoneNumber;
    }
  } else {
    phone = address;

    const contact = await Contact.findOne({
      organization,
      phoneNumber: phone,
    }).select("email").lean();

    const candidate = String(
      contact?.email || ""
    ).trim().toLowerCase();

    if (validEmail(candidate)) {
      const matching = await Contact.find({
        organization,
        email: candidate,
      }).select("phoneNumber").limit(2).lean();

      if (
        matching.length === 1 &&
        matching[0].phoneNumber === phone
      ) {
        email = candidate;
      }
    }
  }

  return { phone, email };
}

/**
 * Channel-specific suppression takes priority over
 * subscription flags and contact imports.
 *
 * WhatsApp and voice suppression must not modify
 * the shared master opt-in field, because existing
 * channel authorization logic also uses that field.
 */
export async function suppressCommunicationAddress(
  organization: Types.ObjectId,
  channel: CommunicationChannel,
  address: string,
  source: "manual" | "whatsapp_reply" | "email_reply" | "voice_reply"
) {
  const normalized = normalizeAddress(channel, address);

  if (channel === "email") {
    await suppressEmailAddress(
      organization,
      normalized,
      source === "manual" ? "manual" : "unsubscribed"
    );
    return;
  }

  const filter = {
    organization,
    phoneNumber: normalized,
  };

  const data = {
    ...filter,
    reason: "opted_out",
    source,
  };

  try {
    if (channel === "whatsapp") {
      await WhatsAppSuppression.updateOne(
        filter,
        { $setOnInsert: data },
        { upsert: true, runValidators: true }
      );
    } else {
      await VoiceSuppression.updateOne(
        filter,
        { $setOnInsert: data },
        { upsert: true, runValidators: true }
      );
    }
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) {
      throw error;
    }

    const existing = channel === "whatsapp"
      ? await WhatsAppSuppression.exists(filter)
      : await VoiceSuppression.exists(filter);

    if (!existing) throw error;
  }

  // CENTRAL WHATSAPP SUBSCRIPTION SYNC
  if (channel === "whatsapp") {
    await optOutContact(
      String(organization),
      normalized,
      "opted_out",
      source,
    );
  }
}

export async function isCommunicationSuppressed(
  organization: Types.ObjectId,
  channel: CommunicationChannel,
  address: string
) {
  const normalized = normalizeAddress(channel, address);

  if (channel === "email") {
    const { EmailSuppression } = await import(
      "../models/EmailCampaignModels.js"
    );

    return Boolean(await EmailSuppression.exists({
      organization,
      email: normalized,
    }));
  }

  const filter = {
    organization,
    phoneNumber: normalized,
  };

  return channel === "whatsapp"
    ? Boolean(await WhatsAppSuppression.exists(filter))
    : Boolean(await VoiceSuppression.exists(filter));
}

/**
 * Call only from a trusted inbound message handler.
 * messageId must be a stable provider or stored message ID.
 *
 * The caller must exclude outgoing messages,
 * quoted email history, group chats and system events.
 */
export async function processCommunicationOptOutReply(input: {
  organizationId: string;
  channel: CommunicationChannel;
  address: string;
  messageId: string;
  reply: string;
}) {
  if (
    !/^[a-f0-9]{24}$/i.test(input.organizationId) ||
    !channels.includes(input.channel) ||
    !input.messageId.trim()
  ) {
    throw new Error("Invalid inbound communication reference.");
  }

  const decision = detectCommunicationOptOut(
    input.reply,
    input.channel
  );

  if (decision.action === "none") {
    return { action: "none" as const };
  }

  const organization = new Types.ObjectId(
    input.organizationId
  );

  if (!await Organization.exists({ _id: organization })) {
    throw new Error("Organization not found.");
  }

  const address = normalizeAddress(
    input.channel,
    input.address
  );

  const eventKey = createHash("sha256")
    .update(JSON.stringify([
      input.channel,
      address,
      input.messageId,
    ]))
    .digest("hex");

  const previous = await CommunicationPreferenceEvent.findOne({
    organization,
    eventKey,
  }).lean();

  if (previous) {
    return {
      action: "duplicate" as const,
      event: previous,
    };
  }

  const appliedChannels: CommunicationChannel[] = [];
  const unresolvedChannels: CommunicationChannel[] = [];

  if (decision.action === "unsubscribe") {
    const targets: CommunicationChannel[] =
      decision.scope === "all"
        ? [...channels]
        : decision.scope === "current"
          ? [input.channel]
          : [decision.scope];

    // Suppress the originating channel first where requested,
    // even if no other customer address can be resolved.
    const source = (
      input.channel + "_reply"
    ) as "whatsapp_reply" | "email_reply" | "voice_reply";

    if (targets.includes(input.channel)) {
      await suppressCommunicationAddress(
        organization,
        input.channel,
        address,
        source
      );

      appliedChannels.push(input.channel);
    }

    const otherTargets = targets.filter(
      target => target !== input.channel
    );

    if (otherTargets.length) {
      const addresses = await resolveAddresses(
        organization,
        input.channel,
        address
      );

      for (const target of otherTargets) {
        const destination = target === "email"
          ? addresses.email
          : addresses.phone;

        if (!destination) {
          unresolvedChannels.push(target);
          continue;
        }

        await suppressCommunicationAddress(
          organization,
          target,
          destination,
          source
        );

        appliedChannels.push(target);
      }
    }
  }

  const status = (
    decision.action === "review" ||
    unresolvedChannels.length > 0
  ) ? "review" : "applied";

  const record = {
    organization,
    eventKey,
    channel: input.channel,
    address,
    messageId: input.messageId.slice(0, 250),
    requestedScope: decision.scope,
    status,
    reason: decision.reason,
    appliedChannels,
    unresolvedChannels,
  };

  try {
    await CommunicationPreferenceEvent.updateOne(
      { organization, eventKey },
      { $setOnInsert: record },
      { upsert: true, runValidators: true }
    );
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) {
      throw error;
    }

    if (!await CommunicationPreferenceEvent.exists({
      organization,
      eventKey,
    })) {
      throw error;
    }
  }

  return {
    action: status,
    appliedChannels,
    unresolvedChannels,
  };
}
