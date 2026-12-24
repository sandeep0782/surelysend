import { setTimeout as delay } from "node:timers/promises";

import VoiceCall from "../models/VoiceCall.js";
import VoiceCampaign from "../models/VoiceCampaign.js";
import Contact from "../models/Contact.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";

import {
  initiateCampaignMockCall,
} from "./telephony/voiceCampaignCallService.js";

import {
  synchronizeMockVoiceCall,
} from "./telephony/voiceCallLifecycleService.js";

import {
  isTerminalCallStatus,
  type TelephonyCallStatus,
} from "./telephony/telephonyTypes.js";

import {
  assertVoiceRunOwnership,
  VoiceLeaseLostError,
  VOICE_WORKER_ID,
} from "./voiceCampaignLeaseService.js";

import {
  withVoiceRunTransaction,
} from "./voiceCampaignTransactionService.js";

interface TelephoneRecipientInput {
  organizationId: string;
  runId: string;
  runRecipientId: string;
  executionToken: string;
}

const MODE = "telephone_simulation" as const;

export async function processTelephoneRecipient(
  input: TelephoneRecipientInput
): Promise<void> {
  const {
    organizationId,
    runId,
    runRecipientId,
    executionToken,
  } = input;

  const recipientFilter = {
    _id: runRecipientId,
    organization: organizationId,
    run: runId,
    mode: MODE,
    status: "processing",
    workerId: VOICE_WORKER_ID,
    executionToken,
  };

  async function ensureOwnership() {
    await assertVoiceRunOwnership(
      runId,
      organizationId,
      executionToken,
      MODE
    );
  }

  async function finalizeRecipient(
    values: Record<string, unknown>
  ) {
    await withVoiceRunTransaction(
      runId,
      organizationId,
      executionToken,
      async session => {
        const result =
          await VoiceCampaignRunRecipient.updateOne(
            recipientFilter,
            {
              $set: {
                ...values,
                workerId: "",
                executionToken: "",
                processingLeaseExpiresAt: null,
                completedAt:
                  values.status === "pending"
                    ? null
                    : new Date(),
              },
            },
            { session, runValidators: true }
          );

        if (result.matchedCount !== 1) {
          throw new VoiceLeaseLostError();
        }
      },
      MODE
    );
  }

  await ensureOwnership();

  const recipient =
    await VoiceCampaignRunRecipient.findOne(
      recipientFilter
    );

  if (!recipient) {
    throw new VoiceLeaseLostError();
  }

  const campaign = await VoiceCampaign.findOne({
    _id: recipient.campaign,
    organization: organizationId,
    executionMode: MODE,
    status: "running",
  }).lean();

  if (!campaign) {
    throw new VoiceLeaseLostError();
  }

  const attemptNumber = recipient.attempts + 1;

  if (
    !Number.isInteger(attemptNumber) ||
    attemptNumber < 1 ||
    attemptNumber > campaign.maxAttempts
  ) {
    throw new Error("Campaign attempt limit exceeded.");
  }

  const existingCall = await VoiceCall.findOne({
    organization: organizationId,
    run: runId,
    runRecipient: runRecipientId,
    attemptNumber,
    telephonyProvider: "mock",
    simulated: true,
  });

  if (!existingCall) {
    const contact = await Contact.exists({
      _id: recipient.contact,
      organization: organizationId,
      isActive: true,
      phoneNumber: recipient.phoneNumber,
    });

    if (!contact) {
      await finalizeRecipient({
        status: "skipped",
        outcome: "not-tested",
        attempts: recipient.attempts,
        retryCount: Math.max(0, recipient.attempts - 1),
        nextAttemptAt: null,
        durationSeconds: recipient.durationSeconds,
        skipReason:
          "Contact inactive, unavailable or phone changed.",
      });

      return;
    }
  }

  await ensureOwnership();

  let call = await initiateCampaignMockCall({
    ...input,
    attemptNumber,
  });

  const deadline = Date.now() + 60_000;

  while (
    !isTerminalCallStatus(
      call.status as TelephonyCallStatus
    )
  ) {
    if (Date.now() >= deadline) {
      throw new Error(
        "Mock call synchronization timed out."
      );
    }

    await delay(2000);
    await ensureOwnership();

    const updated = await synchronizeMockVoiceCall(
      organizationId,
      call._id.toString(),
      false,
      {
        runId,
        runRecipientId,
        executionToken,
      }
    );

    if (!updated) {
      throw new Error("Simulated call record unavailable.");
    }

    call = updated;
  }

  await ensureOwnership();

  const retryable =
    ["busy", "no-answer", "failed"].includes(call.status) &&
    Boolean(call.providerCallId) &&
    attemptNumber < campaign.maxAttempts;

  if (retryable) {
    const nextAttemptAt = new Date(
      (call.endedAt || new Date()).getTime() +
      campaign.retryIntervalMinutes * 60_000
    );

    await finalizeRecipient({
      status: "pending",
      outcome: "pending",
      attempts: attemptNumber,
      retryCount: Math.max(0, attemptNumber - 1),
      lastAttemptAt: call.initiatedAt,
      lastCallStatus: call.status,
      nextAttemptAt,
      durationSeconds:
        recipient.durationSeconds + call.durationSeconds,
      conversation: call.conversation,
      skipReason: "",
      errorMessage:
        "Retry scheduled after call status: " + call.status,
    });

    console.log("[VOICE CAMPAIGN] Retry scheduled", {
      runId,
      runRecipientId,
      completedAttempt: attemptNumber,
      nextAttempt: attemptNumber + 1,
      nextAttemptAt: nextAttemptAt.toISOString(),
    });

    return;
  }

  await finalizeRecipient({
    status:
      call.status === "completed"
        ? "simulated"
        : call.status === "cancelled"
          ? "cancelled"
          : "failed",

    outcome: "not-tested",
    attempts: call.providerCallId
      ? attemptNumber
      : recipient.attempts,
    retryCount: Math.max(
      0,
      (call.providerCallId
        ? attemptNumber
        : recipient.attempts) - 1
    ),
    lastAttemptAt: call.initiatedAt || recipient.lastAttemptAt,
    lastCallStatus: call.status,
    nextAttemptAt: null,
    durationSeconds:
      recipient.durationSeconds + call.durationSeconds,
    conversation: call.conversation,
    skipReason: "",
    errorMessage:
      call.status === "completed"
        ? ""
        : "Simulated call ended with status: " + call.status,
  });
}
