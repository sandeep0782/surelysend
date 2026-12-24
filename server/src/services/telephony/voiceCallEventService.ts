import type { ClientSession } from "mongoose";

import VoiceCampaignRunRecipient from "../../models/VoiceCampaignRunRecipient.js";

import {
  withVoiceRunTransaction,
} from "../voiceCampaignTransactionService.js";

import {
  VOICE_WORKER_ID,
  VoiceLeaseLostError,
} from "../voiceCampaignLeaseService.js";

export interface CampaignCallExecutionContext {
  runId: string;
  runRecipientId: string;
  executionToken: string;
}

import VoiceConversation from "../../models/VoiceConversation.js";
import mongoose from "mongoose";

import VoiceCall from "../../models/VoiceCall.js";
import VoiceCallEvent from "../../models/VoiceCallEvent.js";

import {
  isTerminalCallStatus,
  type TelephonyCallStatus,
  type TelephonyStatusEvent,
} from "./telephonyTypes.js";

const statusRank: Record<TelephonyCallStatus, number> = {
  queued: 0,
  initiated: 1,
  ringing: 2,
  "in-progress": 3,
  completed: 4,
  busy: 4,
  "no-answer": 4,
  failed: 4,
  cancelled: 4,
};

export async function processMockCallEvent(
  organizationId: string,
  event: TelephonyStatusEvent,
  context?: CampaignCallExecutionContext
) {
  if (!/^[a-fA-F0-9]{24}$/.test(organizationId)) {
    throw new Error("Invalid organization reference.");
  }

  if (event.provider !== "mock" || !event.simulated) {
    throw new Error("Only mock events are permitted.");
  }

  if (
    !event.eventId.trim() ||
    event.eventId.length > 250 ||
    !event.providerCallId.trim() ||
    event.providerCallId.length > 250
  ) {
    throw new Error("Invalid event reference.");
  }

  if (!Object.hasOwn(statusRank, event.status)) {
    throw new Error("Invalid call status.");
  }

  if (
    !(event.occurredAt instanceof Date) ||
    !Number.isFinite(event.occurredAt.getTime()) ||
    event.occurredAt.getTime() > Date.now() + 5000
  ) {
    throw new Error("Invalid event timestamp.");
  }

  if (
    event.durationSeconds !== undefined &&
    (
      !Number.isInteger(event.durationSeconds) ||
      event.durationSeconds < 0 ||
      event.durationSeconds > 300
    )
  ) {
    throw new Error("Invalid call duration.");
  }

  const operation = async (session: ClientSession) => {
      const call = await VoiceCall.findOne({
        organization: organizationId,
        telephonyProvider: "mock",
        providerCallId: event.providerCallId,
        simulated: true,
      }).session(session);

      if (!call) {
        throw new Error("Call not found.");
      }

      if (call.run || call.runRecipient || call.campaign) {
        if (
          !context ||
          call.run?.toString() !== context.runId ||
          call.runRecipient?.toString() !== context.runRecipientId
        ) {
          throw new VoiceLeaseLostError();
        }

        const ownedRecipient =
          await VoiceCampaignRunRecipient.exists({
            _id: context.runRecipientId,
            organization: organizationId,
            campaign: call.campaign,
            run: context.runId,
            mode: "telephone_simulation",
            status: "processing",
            workerId: VOICE_WORKER_ID,
            executionToken: context.executionToken,
          }).session(session);

        if (!ownedRecipient) {
          throw new VoiceLeaseLostError();
        }
      } else if (context) {
        throw new Error("Campaign context does not match call.");
      }

      const existing = await VoiceCallEvent.findOne({
        organization: organizationId,
        provider: "mock",
        eventId: event.eventId,
      }).session(session);

      if (existing) {
        if (
          existing.call.toString() !== call._id.toString() ||
          existing.status !== event.status ||
          existing.occurredAt.getTime() !==
            event.occurredAt.getTime() ||
          (existing.durationSeconds ?? null) !==
            (event.durationSeconds ?? null)
        ) {
          throw new Error("Conflicting event identifier.");
        }

        return {
          duplicate: true,
          applied: false,
          callId: call._id.toString(),
          status: call.status,
        };
      }

      const currentStatus =
        call.status as TelephonyCallStatus;

      const outdated =
        !!call.lastEventAt &&
        event.occurredAt.getTime() <
          call.lastEventAt.getTime();

      const regression =
        statusRank[event.status] <
        statusRank[currentStatus];

      const ignored =
        outdated ||
        regression ||
        isTerminalCallStatus(currentStatus);

      const now = new Date();

      await VoiceCallEvent.create(
        [{
          organization: organizationId,
          call: call._id,
          provider: "mock",
          providerCallId: event.providerCallId,
          eventId: event.eventId,
          status: event.status,
          source: "simulation",
          simulated: true,
          occurredAt: event.occurredAt,
          durationSeconds: event.durationSeconds ?? null,
          processingStatus: ignored
            ? "ignored"
            : "processed",
          processingAttempts: 1,
          processedAt: now,
        }],
        { session }
      );

      if (ignored) {
        return {
          duplicate: false,
          applied: false,
          callId: call._id.toString(),
          status: currentStatus,
        };
      }

      const changes: Record<string, unknown> = {
        status: event.status,
        lastEventAt: event.occurredAt,
        billableSeconds: 0,
      };

      if (event.durationSeconds !== undefined) {
        changes.durationSeconds = Math.max(
          call.durationSeconds,
          Math.min(
            event.durationSeconds,
            call.maxDurationSeconds
          )
        );
      }

      if (event.status === "initiated" && !call.initiatedAt) {
        changes.initiatedAt = event.occurredAt;
      }

      if (event.status === "ringing" && !call.ringingAt) {
        changes.ringingAt = event.occurredAt;
      }

      if (
        event.status === "in-progress" &&
        !call.answeredAt
      ) {
        changes.answeredAt = event.occurredAt;
      }

      if (isTerminalCallStatus(event.status)) {
        changes.endedAt = event.occurredAt;
      }

      const updated = await VoiceCall.updateOne(
        {
          _id: call._id,
          organization: organizationId,
          status: currentStatus,
        },
        { $set: changes },
        { session, runValidators: true }
      );

      if (updated.matchedCount !== 1) {
        throw new Error("Call status changed concurrently.");
      }

      if (call.conversation) {
        const conversationStatus =
          event.status === "completed"
            ? "completed"
            : event.status === "cancelled"
              ? "cancelled"
              : ["failed", "busy", "no-answer"].includes(event.status)
                ? "failed"
                : event.status === "in-progress"
                  ? "in-progress"
                  : "initiated";

        const conversationChanges: Record<string, unknown> = {
          status: conversationStatus,
          analysisStatus: "skipped",
          outcome: "pending",
          summary: context
            ? "Simulated campaign call. No actual conversation."
            : "Simulated telephone test. No actual call.",
          durationSeconds: 0,
        };

        if (isTerminalCallStatus(event.status)) {
          conversationChanges.endedAt = event.occurredAt;
        }

        await VoiceConversation.updateOne(
          {
            _id: call.conversation,
            organization: organizationId,
            voiceAgent: call.voiceAgent,
            channel: "phone",
            direction: "outbound",
            status: {
              $in: ["initiated", "in-progress"],
            },
          },
          {
            $set: conversationChanges,
          },
          {
            session,
            runValidators: true,
          }
        );
      }

      return {
        duplicate: false,
        applied: true,
        callId: call._id.toString(),
        status: event.status,
      };
  };

  if (context) {
    return withVoiceRunTransaction(
      context.runId,
      organizationId,
      context.executionToken,
      operation,
      "telephone_simulation"
    );
  }

  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(
      () => operation(session),
      {
      readPreference: "primary",
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      maxCommitTimeMS: 10000,
    });
  } finally {
    await session.endSession();
  }
}
