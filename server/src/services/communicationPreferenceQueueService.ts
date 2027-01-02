import { Types } from "mongoose";

import {
  CommunicationPreferenceJob,
} from "../models/CommunicationPreferenceJob.js";

import {
  detectCommunicationOptOut,
  type CommunicationChannel,
} from "./communicationOptOutDetectionService.js";

export async function enqueueCommunicationPreference(input: {
  organizationId: string;
  channel: CommunicationChannel;
  address: string;
  messageId: string;
  reply: string;
}) {
  if (!/^[a-f0-9]{24}$/i.test(input.organizationId)) {
    throw new Error("Invalid organization reference.");
  }

  if (!["whatsapp", "email", "voice"].includes(input.channel)) {
    throw new Error("Invalid communication channel.");
  }

  const address = input.channel === "email"
    ? input.address.trim().toLowerCase()
    : input.address.trim().replace(/^\+/, "");

  const validAddress = input.channel === "email"
    ? address.length <= 254 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
    : /^[1-9]\d{7,14}$/.test(address);

  if (!validAddress) {
    throw new Error("Invalid communication address.");
  }

  const messageId = input.messageId.trim();
  const reply = input.reply.trim().slice(0, 10000);

  if (!messageId || messageId.length > 250) {
    throw new Error("Invalid message reference.");
  }

  const decision = detectCommunicationOptOut(
    reply,
    input.channel
  );

  if (decision.action === "none") {
    return { queued: false };
  }

  const filter = {
    organization: new Types.ObjectId(input.organizationId),
    channel: input.channel,
    address,
    messageId,
  };

  try {
    await CommunicationPreferenceJob.updateOne(
      filter,
      {
        $setOnInsert: {
          ...filter,
          reply,
          status: "pending",
          attempts: 0,
          nextAttemptAt: new Date(),
        },
      },
      {
        upsert: true,
        runValidators: true,
      }
    );
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) {
      throw error;
    }

    if (!await CommunicationPreferenceJob.exists(filter)) {
      throw error;
    }
  }

  const job = await CommunicationPreferenceJob.findOne(
    filter
  ).select("_id").lean();

  if (!job) {
    throw new Error("Preference job not found after enqueue.");
  }

  return {
    queued: true,
    jobId: String(job._id),
  };
}
