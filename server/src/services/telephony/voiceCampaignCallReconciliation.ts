import type { ClientSession } from "mongoose";

import VoiceCall from "../../models/VoiceCall.js";
import VoiceCallEvent from "../../models/VoiceCallEvent.js";
import VoiceConversation from "../../models/VoiceConversation.js";
import VoiceCampaignRunRecipient from "../../models/VoiceCampaignRunRecipient.js";

interface ReconciliationInput {
  organizationId: string;
  campaignId: string;
  runId: string;
  terminalStatus: "failed" | "cancelled";
  reason: string;
  session: ClientSession;
}

export async function reconcileTelephoneCampaignCalls(
  input: ReconciliationInput
): Promise<void> {
  const {
    organizationId,
    campaignId,
    runId,
    terminalStatus,
    reason,
    session,
  } = input;

  const now = new Date();

  const calls = await VoiceCall.find({
    organization: organizationId,
    campaign: campaignId,
    run: runId,
    telephonyProvider: "mock",
    simulated: true,
  })
    .sort({ attemptNumber: -1, createdAt: -1, _id: -1 })
    .session(session);

  const recipientTotals = new Map<
    string,
    { attempts: number; durationSeconds: number }
  >();

  for (const call of calls) {
    if (!call.runRecipient) continue;

    const key = call.runRecipient.toString();

    const totals = recipientTotals.get(key) || {
      attempts: 0,
      durationSeconds: 0,
    };

    if (call.providerCallId) {
      totals.attempts = Math.max(
        totals.attempts,
        call.attemptNumber
      );
    }

    totals.durationSeconds += call.durationSeconds || 0;

    recipientTotals.set(key, totals);
  }

  const reconciledRecipients = new Set<string>();

  for (const call of calls) {
    const active = [
      "queued",
      "initiated",
      "ringing",
      "in-progress",
    ].includes(call.status);

    const finalStatus = active
      ? terminalStatus
      : call.status;

    if (active) {
      const updated = await VoiceCall.updateOne(
        {
          _id: call._id,
          organization: organizationId,
          run: runId,
          telephonyProvider: "mock",
          simulated: true,
          status: call.status,
        },
        {
          $set: {
            status: terminalStatus,
            endedAt: now,
            lastEventAt: now,
            billableSeconds: 0,
            errorMessage: reason,
          },
        },
        { session, runValidators: true }
      );

      if (updated.matchedCount !== 1) {
        throw new Error("Call reconciliation conflict.");
      }

      if (call.providerCallId) {
        await VoiceCallEvent.create(
          [{
            organization: organizationId,
            call: call._id,
            provider: "mock",
            providerCallId: call.providerCallId,
            eventId:
              "reconcile:" +
              call._id.toString() +
              ":" +
              terminalStatus,
            status: terminalStatus,
            source: "simulation",
            simulated: true,
            occurredAt: now,
            durationSeconds: call.durationSeconds,
            processingStatus: "processed",
            processingAttempts: 1,
            processedAt: now,
          }],
          { session }
        );
      }
    }

    if (call.conversation) {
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
          $set: {
            status:
              finalStatus === "completed"
                ? "completed"
                : finalStatus === "cancelled"
                  ? "cancelled"
                  : "failed",
            endedAt: call.endedAt || now,
            analysisStatus: "skipped",
            outcome: "pending",
            durationSeconds: 0,
            summary:
              "Simulated campaign call. No actual conversation.",
          },
        },
        { session, runValidators: true }
      );
    }

    if (call.runRecipient) {
      const key = call.runRecipient.toString();

      if (reconciledRecipients.has(key)) {
        continue;
      }

      reconciledRecipients.add(key);

      const totals = recipientTotals.get(key)!;

      const recipientStatus =
        finalStatus === "completed"
          ? "simulated"
          : terminalStatus;

      await VoiceCampaignRunRecipient.updateOne(
        {
          _id: call.runRecipient,
          organization: organizationId,
          campaign: campaignId,
          run: runId,
          mode: "telephone_simulation",
          status: {
            $in: ["pending", "processing"],
          },
        },
        {
          $set: {
            status: recipientStatus,
            outcome: "not-tested",
            attempts: totals.attempts,
            retryCount: Math.max(0, totals.attempts - 1),
            nextAttemptAt: null,
            lastCallStatus: finalStatus,
            durationSeconds: totals.durationSeconds,
            conversation: call.conversation,
            completedAt:
              recipientStatus === "simulated"
                ? call.endedAt || now
                : now,
            workerId: "",
            executionToken: "",
            processingLeaseExpiresAt: null,
            errorMessage:
              recipientStatus === "simulated"
                ? ""
                : reason,
          },
        },
        { session, runValidators: true }
      );
    }
  }
}
