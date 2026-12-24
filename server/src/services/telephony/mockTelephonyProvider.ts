import { createHash } from "node:crypto";

import {
  type TelephonyProvider,
  type TelephonyCapabilities,
  type CreateTelephonyCallInput,
  type TelephonyCallResult,
  type TelephonyCallDetails,
  isTerminalCallStatus,
} from "./telephonyTypes.js";

interface MockCallRecord {
  input: CreateTelephonyCallInput;
  fingerprint: string;
  details: TelephonyCallDetails;
  createdAt: Date;
}

export class MockTelephonyProvider
  implements TelephonyProvider {

  readonly name = "mock" as const;

  readonly capabilities: TelephonyCapabilities = {
    outboundCalling: true,
    inboundCalling: false,
    audioStreaming: false,
    callRecording: false,
    statusWebhooks: false,
    simulated: true,
  };

  private readonly calls =
    new Map<string, MockCallRecord>();

  async createCall(
    input: CreateTelephonyCallInput
  ): Promise<TelephonyCallResult> {

    if (
      !input.organizationId ||
      !input.idempotencyKey ||
      !input.voiceAgentId ||
      !input.conversationId
    ) {
      throw new Error("Required call information is missing.");
    }

    if (!/^\+?[1-9]\d{7,14}$/.test(input.to)) {
      throw new Error("Invalid destination phone number.");
    }

    if (
      !Number.isInteger(input.maxDurationSeconds) ||
      input.maxDurationSeconds < 30 ||
      input.maxDurationSeconds > 300
    ) {
      throw new Error("Invalid maximum call duration.");
    }

    const providerCallId =
      "mock_" +
      createHash("sha256")
        .update(JSON.stringify([
          input.organizationId,
          input.idempotencyKey,
        ]))
        .digest("hex");

    const fingerprint = JSON.stringify([
      input.organizationId,
      input.voiceAgentId,
      input.conversationId,
      input.campaignId,
      input.runId,
      input.recipientId,
      input.from,
      input.to,
      input.maxDurationSeconds,
    ]);

    const existing = this.calls.get(providerCallId);

    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        throw new Error(
          "Idempotency key reused with different call information."
        );
      }

      this.refreshStatus(existing);

      return {
        provider: this.name,
        providerCallId,
        status: existing.details.status,
        simulated: true,
        createdAt: existing.createdAt,
      };
    }

    const now = new Date();

    this.calls.set(providerCallId, {
      input: { ...input },
      fingerprint,
      createdAt: now,
      details: {
        provider: this.name,
        providerCallId,
        direction: "outbound",
        status: "initiated",
        durationSeconds: 0,
        simulated: true,
        startedAt: now,
        answeredAt: null,
        endedAt: null,
      },
    });

    return {
      provider: this.name,
      providerCallId,
      status: "initiated",
      simulated: true,
      createdAt: now,
    };
  }

  private refreshStatus(record: MockCallRecord): void {
    const details = record.details;

    if (isTerminalCallStatus(details.status)) return;

    const elapsedMs =
      Date.now() - record.createdAt.getTime();

    const answerDelayMs = 5000;

    const simulatedDurationSeconds = Math.min(
      15,
      record.input.maxDurationSeconds
    );

    const finishMs =
      answerDelayMs + simulatedDurationSeconds * 1000;

    if (elapsedMs >= finishMs) {
      details.status = "completed";
      details.answeredAt = new Date(
        record.createdAt.getTime() + answerDelayMs
      );
      details.endedAt = new Date(
        record.createdAt.getTime() + finishMs
      );
      details.durationSeconds = simulatedDurationSeconds;
      return;
    }

    if (elapsedMs >= answerDelayMs) {
      details.status = "in-progress";
      details.answeredAt = new Date(
        record.createdAt.getTime() + answerDelayMs
      );
      details.durationSeconds = Math.floor(
        (elapsedMs - answerDelayMs) / 1000
      );
      return;
    }

    if (elapsedMs >= 2000) {
      details.status = "ringing";
    }
  }

  async getCall(
    providerCallId: string
  ): Promise<TelephonyCallDetails> {

    const record = this.calls.get(providerCallId);

    if (!record) {
      throw new Error("Mock call not found.");
    }

    this.refreshStatus(record);

    return structuredClone(record.details);
  }

  async endCall(
    providerCallId: string
  ): Promise<TelephonyCallDetails> {

    const record = this.calls.get(providerCallId);

    if (!record) {
      throw new Error("Mock call not found.");
    }

    this.refreshStatus(record);

    if (!isTerminalCallStatus(record.details.status)) {
      record.details.status =
        record.details.answeredAt
          ? "completed"
          : "cancelled";

      record.details.endedAt = new Date();
    }

    return structuredClone(record.details);
  }
}

export const mockTelephonyProvider =
  new MockTelephonyProvider();
