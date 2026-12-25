export type VoiceCallStatus =
  | "queued"
  | "initiated"
  | "ringing"
  | "in-progress"
  | "completed"
  | "busy"
  | "no-answer"
  | "failed"
  | "cancelled";

export interface VoiceCall {
  _id: string;
  organization: string;
  organizationName?: string;
  organizationStatus?: string;
  campaign?: string | null;
  run?: string | null;
  runRecipient?: string | null;
  voiceAgent: string | {
    _id: string;
    name: string;
    language: string;
  } | null;
  conversation: string | null;
  telephonyProvider: string;
  aiProvider: string;
  providerCallId: string;
  status: VoiceCallStatus;
  direction: "inbound" | "outbound";
  simulated: boolean;
  durationSeconds: number;
  billableSeconds: number;
  initiatedAt: string | null;
  ringingAt: string | null;
  answeredAt: string | null;
  endedAt: string | null;
  errorMessage: string;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceCallEvent {
  _id: string;
  eventId: string;
  status: VoiceCallStatus;
  source: string;
  simulated: boolean;
  occurredAt: string;
  durationSeconds: number | null;
  processingStatus: string;
}

export type VoiceCallFilter = "all" | VoiceCallStatus;

export interface VoiceCallStatistics {
  totalCalls: number;
  activeCalls: number;
  completedCalls: number;
  failedCalls: number;
  cancelledCalls: number;
  busyCalls: number;
  noAnswerCalls: number;
  totalDurationSeconds: number;
  totalBillableSeconds: number;
  actualCalls: number;
  statusCounts: Record<VoiceCallStatus, number>;
}

export interface VoiceCallList {
  calls: VoiceCall[];
  total: number;
  page: number;
  pageSize: number;
  status: VoiceCallFilter;
  statistics: VoiceCallStatistics;
  liveCallingEnabled: boolean;
}

export interface VoiceCallDetails {
  call: VoiceCall;
  events: VoiceCallEvent[];
}

export interface TelephonyConfig {
  enabled: boolean;
  provider: string;
  liveCallingEnabled: boolean;
  providers: Array<{
    name: string;
    selected: boolean;
    available: boolean;
    capabilities: {
      outboundCalling: boolean;
      inboundCalling: boolean;
      audioStreaming: boolean;
      callRecording: boolean;
      statusWebhooks: boolean;
      simulated: boolean;
    };
  }>;
}

function scope(organizationId: string) {
  if (!/^[a-f0-9]{24}$/i.test(organizationId)) {
    throw new Error("Invalid organization ID.");
  }

  return "/admin/" + encodeURIComponent(organizationId);
}

function callPath(
  organizationId: string,
  callId: string
) {
  if (!/^[a-f0-9]{24}$/i.test(callId)) {
    throw new Error("Invalid call ID.");
  }

  return scope(organizationId) +
    "/" + encodeURIComponent(callId);
}

async function request<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  const response = await fetch(
    "/api/proxy/voice-calls" + path,
    {
      ...init,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    }
  );

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(
      result?.message || "Telephone request failed."
    );
  }

  return result.data as T;
}

function post(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  };
}

export function getTelephonyConfig(
  organizationId: string,
  signal?: AbortSignal
) {
  return request<TelephonyConfig>(
    scope(organizationId) + "/config",
    { signal }
  );
}

export function createMockVoiceCall(
  organizationId: string,
  voiceAgentId: string,
  idempotencyKey: string
) {
  return request<VoiceCall>(
    scope(organizationId) + "/test",
    post({
      voiceAgentId,
      idempotencyKey,
      confirmed: true,
    })
  );
}

export function listAllAdminVoiceCalls(
  page = 1,
  signal?: AbortSignal,
  status: VoiceCallFilter = "all"
) {
  const query = new URLSearchParams({
    page: String(page),
    status,
  });

  return request<VoiceCallList>(
    "/admin/all?" + query.toString(),
    { signal }
  );
}

export function listVoiceCalls(
  organizationId: string,
  page = 1,
  signal?: AbortSignal,
  status: VoiceCallFilter = "all"
) {
  const query = new URLSearchParams({
    page: String(page),
    status,
  });

  return request<VoiceCallList>(
    scope(organizationId) + "?" + query.toString(),
    { signal }
  );
}

export function getVoiceCall(
  organizationId: string,
  callId: string,
  signal?: AbortSignal
) {
  return request<VoiceCallDetails>(
    callPath(organizationId, callId),
    { signal }
  );
}

export function synchronizeVoiceCall(
  organizationId: string,
  callId: string
) {
  return request<VoiceCall>(
    callPath(organizationId, callId) + "/sync",
    post({ confirmed: true })
  );
}

export function endVoiceCall(
  organizationId: string,
  callId: string
) {
  return request<VoiceCall>(
    callPath(organizationId, callId) + "/end",
    post({ confirmed: true })
  );
}

export function isTerminalVoiceCall(
  status: VoiceCallStatus
): boolean {
  return [
    "completed",
    "busy",
    "no-answer",
    "failed",
    "cancelled",
  ].includes(status);
}


export interface PlivoLiveConfig {
  provider: string;
  enabled: boolean;
  configured: boolean;
  destination: string;
  maxDurationSeconds: number;
}

export interface PlivoLiveCall extends VoiceCall {
  toNumber: string;
  fromNumber: string;
  dispatchStatus: string;
}

export function getPlivoLiveConfig(
  organizationId: string,
  signal?: AbortSignal
) {
  return request<PlivoLiveConfig>(
    scope(organizationId) + "/live-config",
    { signal }
  );
}

export function createPlivoLiveCall(
  organizationId: string,
  voiceAgentId: string,
  idempotencyKey: string
) {
  return request<PlivoLiveCall>(
    scope(organizationId) + "/live-test",
    post({
      voiceAgentId,
      idempotencyKey,
      confirmed: true,
    })
  );
}

export function listPlivoLiveCalls(
  organizationId: string,
  signal?: AbortSignal
) {
  return request<{ calls: PlivoLiveCall[] }>(
    scope(organizationId) + "/live-calls",
    { signal }
  );
}


export interface TelephoneHistoryRow {
  _id: string;
  organization?: string;
  organizationName?: string;
  organizationStatus?: string;
  voiceAgent?: string;
  voiceAgentName?: string;
  toNumber: string;
  fromNumber: string;
  status: VoiceCallStatus;
  dispatchStatus: string;
  durationSeconds: number;
  billableSeconds: number;
  createdAt: string;
  endedAt?: string | null;
  campaign?: string | null;
  currency?: string;
  billingCost?: string | null;
  billingStatus?: "pending" | "syncing" | "synced" | "failed";
  billingReconciledAt?: string | null;
  errorMessage?: string;
  conversationInfo?: {
    contactName?: string;
    outcome?: string;
    sentiment?: string;
    analysisStatus?: string;
    followUpRequired?: boolean;
  };
}

export interface TelephoneHistoryList {
  statistics?: {
    totalCalls: number;
    completedCalls: number;
    activeCalls: number;
    unsuccessfulCalls: number;
    totalDurationSeconds: number;
  };
  calls: TelephoneHistoryRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TelephoneHistoryDetails {
  call: TelephoneHistoryRow;
  conversation: {
    contactName?: string;
    phoneNumber?: string;
    summary?: string;
    outcome?: string;
    sentiment?: string;
    followUpRequired?: boolean;
    followUpReason?: string;
    keyPoints?: string[];
    analysisStatus?: string;
    analysisModel?: string;
    analyzedAt?: string;
    messages: {
      role: "user" | "assistant";
      text: string;
      timestamp: string;
    }[];
  } | null;
}

export function listTelephoneHistory(
  organizationId: string,
  voiceAgentId: string,
  page: number,
  status: VoiceCallFilter,
  search: string,
  signal?: AbortSignal
) {
  const query = new URLSearchParams({
    voiceAgentId,
    page: String(page),
    status,
    q: search,
  });

  return request<TelephoneHistoryList>(
    scope(organizationId) + "/live-history?" + query.toString(),
    { signal }
  );
}

export function getTelephoneHistoryDetails(
  organizationId: string,
  voiceAgentId: string,
  callId: string,
  signal?: AbortSignal
) {
  if (!/^[a-f0-9]{24}$/i.test(callId)) {
    throw new Error("Invalid call reference.");
  }

  const query = new URLSearchParams({ voiceAgentId });

  return request<TelephoneHistoryDetails>(
    scope(organizationId) + "/live-history/" +
      encodeURIComponent(callId) + "?" + query.toString(),
    { signal }
  );
}


export function listAllTelephoneHistory(
  page: number,
  status: VoiceCallFilter,
  search: string,
  signal?: AbortSignal
) {
  const query = new URLSearchParams({
    page: String(page),
    status,
    q: search,
  });

  return request<TelephoneHistoryList>(
    "/admin/live-history-all?" + query.toString(),
    { signal }
  );
}
