import {
  plivoCallScope,
} from "./plivoCampaignAuthorization.js";

import mongoose from "mongoose";
import { createHash } from "node:crypto";

import VoiceCall from "../../models/VoiceCall.js";
import VoiceCallEvent from "../../models/VoiceCallEvent.js";
import VoiceConversation from "../../models/VoiceConversation.js";

import {
  isTerminalCallStatus,
  type TelephonyCallStatus,
} from "./telephonyTypes.js";

interface PlivoWebhookEvent {
  callId: string;
  providerCallId: string;
  status: TelephonyCallStatus;
  durationSeconds?: number;
}

const statusOrder: Record<string, number> = {
  queued: 0,
  initiated: 1,
  ringing: 2,
  "in-progress": 3,
};

export async function processPlivoWebhookEvent(
  input: PlivoWebhookEvent
) {
  if (
    !/^[a-f0-9]{24}$/i.test(input.callId) ||
    !input.providerCallId ||
    input.providerCallId.length > 250
  ) {
    throw new Error("Invalid Plivo call reference.");
  }

  if (
    input.durationSeconds !== undefined &&
    (
      !Number.isSafeInteger(input.durationSeconds) ||
      input.durationSeconds < 0
    )
  ) {
    throw new Error("Invalid call duration.");
  }

  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(async () => {
      const call = await VoiceCall.findOne({
        _id: input.callId,
        telephonyProvider: "plivo",
        simulated: false,
        ...plivoCallScope(true),
        dispatchStatus: {
          $in: ["dispatching", "accepted", "uncertain"],
        },
      }).session(session);

      if (!call) {
        throw new Error("Plivo test call not found.");
      }

      if (
        call.providerCallId &&
        call.providerCallId !== input.providerCallId
      ) {
        throw new Error("Plivo call UUID mismatch.");
      }

      const eventId = "plivo_" + createHash("sha256")
        .update(JSON.stringify([
          input.callId,
          input.providerCallId,
          input.status,
          input.durationSeconds ?? null,
        ]))
        .digest("hex");

      const existing = await VoiceCallEvent.findOne({
        organization: call.organization,
        provider: "plivo",
        eventId,
      }).session(session);

      if (existing) {
        return {
          duplicate: true,
          applied: false,
        };
      }

      const now = new Date();

      const terminal = isTerminalCallStatus(call.status);

      const regression =
        !isTerminalCallStatus(input.status) &&
        (statusOrder[input.status] ?? -1) <
        (statusOrder[call.status] ?? -1);

      const ignored = terminal || regression;

      await VoiceCallEvent.create([{
        organization: call.organization,
        call: call._id,
        provider: "plivo",
        providerCallId: input.providerCallId,
        eventId,
        status: input.status,
        source: "webhook",
        simulated: false,
        occurredAt: now,
        receivedAt: now,
        durationSeconds: input.durationSeconds ?? null,
        processingStatus: ignored ? "ignored" : "processed",
        processedAt: now,
        processingAttempts: 1,
      }], { session });

      if (ignored) {
        return {
          duplicate: false,
          applied: false,
        };
      }

      const changes: Record<string, unknown> = {
        providerCallId: input.providerCallId,
        status: input.status,
        lastEventAt: now,
      };

      if (!call.initiatedAt) {
        changes.initiatedAt = now;
      }

      if (
        input.status === "ringing" &&
        !call.ringingAt
      ) {
        changes.ringingAt = now;
      }

      if (
        input.status === "in-progress" &&
        !call.answeredAt
      ) {
        changes.answeredAt = now;
      }

      if (input.durationSeconds !== undefined) {
        changes.durationSeconds = Math.max(
          call.durationSeconds || 0,
          input.durationSeconds
        );
      }

      const ended = isTerminalCallStatus(input.status);

      if (ended) {
        changes.endedAt = now;

        // Release only the lock belonging to this call.
        // The terminal status and lock release are atomic.
        if (call.liveTestLock === "plivo-live-test") {
          changes.liveTestLock = "";
        }
      }

      await VoiceCall.updateOne(
        {
          _id: call._id,
          organization: call.organization,
        },
        { $set: changes },
        { session, runValidators: true }
      );

      if (
        call.conversation &&
        (input.status === "in-progress" || ended)
      ) {
        const conversationChanges: Record<string, unknown> = {
          status: ended
            ? input.status === "completed"
              ? "completed"
              : input.status === "cancelled"
                ? "cancelled"
                : "failed"
            : "in-progress",
        };

        if (ended) {
          conversationChanges.endedAt = now;
          conversationChanges.durationSeconds =
            changes.durationSeconds ?? call.durationSeconds ?? 0;

          if (input.status === "no-answer") {
            conversationChanges.outcome = "no-answer";
          }
        }

        await VoiceConversation.updateOne(
          {
            _id: call.conversation,
            organization: call.organization,
            voiceAgent: call.voiceAgent,
            channel: "phone",
            direction: "outbound",
            status: {
              $in: ["initiated", "in-progress"],
            },
          },
          { $set: conversationChanges },
          { session, runValidators: true }
        );
      }

      return {
        duplicate: false,
        applied: true,
      };
    });
  } finally {
    await session.endSession();
  }
}
