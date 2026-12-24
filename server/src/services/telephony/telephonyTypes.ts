export type TelephonyProviderName =
  | "mock"
  | "twilio"
  | "exotel"
  | "plivo"
  | "other";

export type TelephonyCallStatus =
  | "queued"
  | "initiated"
  | "ringing"
  | "in-progress"
  | "completed"
  | "busy"
  | "no-answer"
  | "failed"
  | "cancelled";

export type TelephonyCallDirection =
  | "inbound"
  | "outbound";

export interface TelephonyCapabilities {
  outboundCalling: boolean;
  inboundCalling: boolean;
  audioStreaming: boolean;
  callRecording: boolean;
  statusWebhooks: boolean;
  simulated: boolean;
}

export interface CreateTelephonyCallInput {
  organizationId: string;
  voiceAgentId: string;
  conversationId: string;
  campaignId?: string;
  runId?: string;
  recipientId?: string;
  from: string;
  to: string;
  idempotencyKey: string;
  maxDurationSeconds: number;
}

export interface TelephonyCallResult {
  provider: TelephonyProviderName;
  providerCallId: string;
  status: TelephonyCallStatus;
  simulated: boolean;
  createdAt: Date;
}

export interface TelephonyCallDetails {
  provider: TelephonyProviderName;
  providerCallId: string;
  status: TelephonyCallStatus;
  direction: TelephonyCallDirection;
  durationSeconds: number;
  simulated: boolean;
  startedAt: Date | null;
  answeredAt: Date | null;
  endedAt: Date | null;
  errorMessage?: string;
}

export interface TelephonyStatusEvent {
  provider: TelephonyProviderName;
  eventId: string;
  providerCallId: string;
  status: TelephonyCallStatus;
  occurredAt: Date;
  durationSeconds?: number;
  errorMessage?: string;
  simulated: boolean;
}

export interface TelephonyProvider {
  readonly name: TelephonyProviderName;
  readonly capabilities: TelephonyCapabilities;

  createCall(
    input: CreateTelephonyCallInput
  ): Promise<TelephonyCallResult>;

  getCall(
    providerCallId: string
  ): Promise<TelephonyCallDetails>;

  endCall(
    providerCallId: string
  ): Promise<TelephonyCallDetails>;
}

export const TERMINAL_CALL_STATUSES:
  readonly TelephonyCallStatus[] = [
    "completed",
    "busy",
    "no-answer",
    "failed",
    "cancelled",
  ];

export function isTerminalCallStatus(
  status: TelephonyCallStatus
): boolean {
  return TERMINAL_CALL_STATUSES.includes(status);
}
