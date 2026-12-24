import type {
  CampaignCallExecutionContext,
} from "./voiceCallEventService.js";

import { createHash } from "node:crypto";
import { processMockCallEvent } from "./voiceCallEventService.js";

import { Types } from "mongoose";

import VoiceCall from "../../models/VoiceCall.js";
import VoiceConversation from "../../models/VoiceConversation.js";
import { Organization } from "../../models/Organization.js";
import { VoiceAgent } from "../../models/VoiceAgent.js";

import {
  getTelephonyProvider,
} from "./telephonyRegistry.js";

import {
  isTerminalCallStatus,
} from "./telephonyTypes.js";

interface CreateMockVoiceCallInput {
  organizationId: string;
  voiceAgentId: string;
  conversationId: string;
  actorId: string;
  campaignId?: string;
  runId?: string;
  runRecipientId?: string;
  contactId?: string;
  attemptNumber?: number;
  to: string;
  from?: string;
  idempotencyKey: string;
  maxDurationSeconds?: number;
}

export async function createMockVoiceCall(
  input: CreateMockVoiceCallInput
) {
  for (const id of [
    input.organizationId,
    input.voiceAgentId,
    input.conversationId,
    input.actorId,
  ]) {
    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      throw new Error("Invalid call reference.");
    }
  }

  if (!/^\+?[1-9]\d{7,14}$/.test(input.to)) {
    throw new Error("Invalid destination number.");
  }

  if (
    !input.idempotencyKey.trim() ||
    input.idempotencyKey.length > 200
  ) {
    throw new Error("Invalid idempotency key.");
  }

  const maxDurationSeconds =
    input.maxDurationSeconds ?? 180;

  if (
    !Number.isInteger(maxDurationSeconds) ||
    maxDurationSeconds < 30 ||
    maxDurationSeconds > 300
  ) {
    throw new Error("Invalid call duration.");
  }

  const provider = getTelephonyProvider("mock");

  if (!provider.capabilities.simulated) {
    throw new Error("Only simulated calls are permitted.");
  }

  const organization =
    new Types.ObjectId(input.organizationId);

  const activeOrganization = await Organization.exists({
    _id: organization,
    status: "active",
  });

  const activeAgent = await VoiceAgent.exists({
    _id: input.voiceAgentId,
    organization,
    isActive: true,
  });

  const conversation = await VoiceConversation.exists({
    _id: input.conversationId,
    organization,
    voiceAgent: input.voiceAgentId,
    channel: "phone",
    direction: "outbound",
  });

  if (!activeOrganization || !activeAgent || !conversation) {
    throw new Error("Invalid organization, agent or conversation.");
  }

  const campaignReferences = [
    input.campaignId,
    input.runId,
    input.runRecipientId,
    input.contactId,
  ];

  const campaignCall = campaignReferences.some(
    value => value !== undefined
  );

  const attemptNumber = input.attemptNumber ?? 1;

  if (
    !Number.isInteger(attemptNumber) ||
    attemptNumber < 1 ||
    attemptNumber > 3
  ) {
    throw new Error("Invalid call attempt number.");
  }

  if (campaignCall) {
    throw new Error(
      "Campaign calls must use the worker-controlled campaign service."
    );
  }

  if (attemptNumber !== 1) {
    throw new Error("Standalone tests support one attempt.");
  }

  const filter = {
    organization,
    idempotencyKey: input.idempotencyKey,
  };

  let call;

  try {
    call = await VoiceCall.findOneAndUpdate(
      filter,
      {
        $setOnInsert: {
          organization,
          voiceAgent: input.voiceAgentId,
          conversation: input.conversationId,
          campaign: input.campaignId ?? null,
          run: input.runId ?? null,
          runRecipient: input.runRecipientId ?? null,
          contact: input.contactId ?? null,
          attemptNumber,
          telephonyProvider: "mock",
          aiProvider: "gemini",
          idempotencyKey: input.idempotencyKey,
          direction: "outbound",
          fromNumber: input.from || "",
          toNumber: input.to,
          simulated: true,
          status: "queued",
          maxDurationSeconds,
          createdBy: input.actorId,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) {
      throw error;
    }

    call = await VoiceCall.findOne(filter);
  }

  if (!call) {
    throw new Error("Unable to create call record.");
  }

  if (
    call.voiceAgent.toString() !== input.voiceAgentId ||
    call.conversation?.toString() !== input.conversationId ||
    (call.campaign?.toString() ?? null) !==
      (input.campaignId ?? null) ||
    (call.run?.toString() ?? null) !==
      (input.runId ?? null) ||
    (call.runRecipient?.toString() ?? null) !==
      (input.runRecipientId ?? null) ||
    (call.contact?.toString() ?? null) !==
      (input.contactId ?? null) ||
    call.attemptNumber !== attemptNumber ||
    call.createdBy.toString() !== input.actorId ||
    call.toNumber !== input.to ||
    call.fromNumber !== (input.from || "") ||
    call.maxDurationSeconds !== maxDurationSeconds ||
    call.telephonyProvider !== "mock" ||
    !call.simulated
  ) {
    throw new Error("Idempotency key conflicts with an existing call.");
  }

  if (call.providerCallId || isTerminalCallStatus(call.status)) {
    return call;
  }

  const result = await provider.createCall({
    organizationId: input.organizationId,
    voiceAgentId: input.voiceAgentId,
    conversationId: input.conversationId,
    campaignId: input.campaignId,
    runId: input.runId,
    recipientId: input.runRecipientId,
    from: input.from || "",
    to: input.to,
    idempotencyKey: input.idempotencyKey,
    maxDurationSeconds,
  });

  await VoiceCall.updateOne(
    {
      _id: call._id,
      organization,
      status: "queued",
      providerCallId: "",
    },
    {
      $set: {
        providerCallId: result.providerCallId,
        status: result.status,
        initiatedAt: result.createdAt,
        lastEventAt: result.createdAt,
      },
    }
  );

  return VoiceCall.findOne({
    _id: call._id,
    organization,
  });
}

export async function synchronizeMockVoiceCall(
  organizationId: string,
  callId: string,
  endCall = false,
  context?: CampaignCallExecutionContext
) {
  if (
    !/^[a-fA-F0-9]{24}$/.test(organizationId) ||
    !/^[a-fA-F0-9]{24}$/.test(callId)
  ) {
    throw new Error("Invalid call reference.");
  }

  const filter = {
    _id: callId,
    organization: organizationId,
    telephonyProvider: "mock",
    simulated: true,
  };

  const call = await VoiceCall.findOne(filter);

  if (!call) {
    throw new Error("Call not found.");
  }

  if (call.run || call.runRecipient || call.campaign) {
    if (
      !context ||
      endCall ||
      call.run?.toString() !== context.runId ||
      call.runRecipient?.toString() !== context.runRecipientId
    ) {
      throw new Error(
        "Campaign calls require worker-controlled synchronization."
      );
    }
  } else if (context) {
    throw new Error("Campaign context does not match call.");
  }

  if (isTerminalCallStatus(call.status)) {
    return call;
  }

  if (!call.providerCallId) {
    throw new Error("Call has not been initiated.");
  }

  const provider = getTelephonyProvider("mock");

  let details;

  try {
    details = endCall
      ? await provider.endCall(call.providerCallId)
      : await provider.getCall(call.providerCallId);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !== "Mock call not found."
    ) {
      throw error;
    }

    if (!call.initiatedAt) {
      throw new Error("Missing mock call initiation timestamp.");
    }

    const startedAt = call.initiatedAt;
    const elapsed = Math.max(
      0,
      Date.now() - startedAt.getTime()
    );

    const answeredAt = new Date(
      startedAt.getTime() + 5000
    );

    const simulatedDuration = Math.min(
      15,
      call.maxDurationSeconds
    );

    const completedAt = new Date(
      answeredAt.getTime() +
      simulatedDuration * 1000
    );

    const answered = elapsed >= 5000;
    const completed = Date.now() >= completedAt.getTime();

    const status = completed
      ? "completed" as const
      : endCall
        ? answered
          ? "completed" as const
          : "cancelled" as const
        : answered
          ? "in-progress" as const
          : elapsed >= 2000
            ? "ringing" as const
            : "initiated" as const;

    details = {
      provider: "mock" as const,
      providerCallId: call.providerCallId,
      direction: "outbound" as const,
      status,
      simulated: true,
      startedAt,
      answeredAt: answered ? answeredAt : null,
      endedAt: completed
        ? completedAt
        : endCall
          ? new Date()
          : null,
      durationSeconds: answered
        ? Math.min(
            simulatedDuration,
            Math.floor((elapsed - 5000) / 1000)
          )
        : 0,
    };
  }

  if (
    details.status === call.status &&
    details.durationSeconds === call.durationSeconds
  ) {
    return call;
  }

  const initiatedAt =
    call.initiatedAt || details.startedAt || call.createdAt;

  const occurredAt =
    details.endedAt ||
    (
      details.status === "in-progress" &&
      details.answeredAt
        ? new Date(
            details.answeredAt.getTime() +
            details.durationSeconds * 1000
          )
        : details.status === "ringing"
          ? new Date(initiatedAt.getTime() + 2000)
          : initiatedAt
    );

  const eventId =
    "mock_event_" +
    createHash("sha256")
      .update(JSON.stringify([
        call.providerCallId,
        details.status,
        details.durationSeconds,
        occurredAt.toISOString(),
      ]))
      .digest("hex");

  await processMockCallEvent(
    organizationId,
    {
      provider: "mock",
      eventId,
      providerCallId: call.providerCallId,
      status: details.status,
      occurredAt,
      durationSeconds: details.durationSeconds,
      simulated: true,
    },
    context
  );

  return VoiceCall.findOne(filter);
}
