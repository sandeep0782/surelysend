export type VoiceCampaignExecutionMode =
  | "dry_run"
  | "telephone_simulation"
  | "telephone_live";

export type VoiceCampaignStatus =
  | "draft"
  | "scheduled"
  | "running"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export interface VoiceCampaignInput {
  executionMode?: VoiceCampaignExecutionMode;
  name: string;
  description: string;
  voiceAgent: string;
  scheduledAt: string | null;
  timezone: "Asia/Kolkata";
  callingWindowStart: string;
  callingWindowEnd: string;
  maxAttempts: number;
  retryIntervalMinutes: number;
  maxCallDurationSeconds: number;
  dailyCallLimit: number;
}

export interface VoiceCampaignAgent {
  _id: string;
  name: string;
  language: string;
  purpose: string;
  isActive: boolean;
}

export interface VoiceCampaign
  extends Omit<VoiceCampaignInput, "voiceAgent"> {
  _id: string;
  organization: string;
  organizationName?: string;
  organizationStatus?: string;
  voiceAgent: VoiceCampaignAgent | string | null;
  status: VoiceCampaignStatus;
  totalRecipients?: number;
  provider: string;
  executionMode: VoiceCampaignExecutionMode;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceCampaignList {
  campaigns: VoiceCampaign[];
  total: number;
  page: number;
  pageSize: number;
  canManage: boolean;
  telephoneSimulationEnabled?: boolean;
  liveCallingEnabled: boolean;
}

export interface VoiceCampaignDetails {
  campaign: VoiceCampaign;
  totalRecipients: number;
  totalRuns: number;
  canManage: boolean;
  telephoneSimulationEnabled?: boolean;
  liveCallingEnabled: boolean;
}

export interface VoiceCampaignContact {
  _id: string;
  name: string;
  phoneNumber: string;
  city: string;
  state: string;
}

export interface VoiceCampaignContactList {
  contacts: VoiceCampaignContact[];
  total: number;
  page: number;
  pageSize: number;
}

export interface VoiceCampaignRecipient {
  _id: string;
  contact: string;
  name: string;
  phoneNumber: string;
  status: string;
  skipReason: string;
  createdAt: string;
}

export interface VoiceCampaignRecipientList {
  recipients: VoiceCampaignRecipient[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AddVoiceRecipientsResult {
  selected: number;
  inserted: number;
  duplicates: number;
  totalRecipients: number;
}

export const defaultVoiceCampaignInput: VoiceCampaignInput = {
  executionMode: "dry_run",
  name: "",
  description: "",
  voiceAgent: "",
  scheduledAt: null,
  timezone: "Asia/Kolkata",
  callingWindowStart: "10:00",
  callingWindowEnd: "18:00",
  maxAttempts: 1,
  retryIntervalMinutes: 1440,
  maxCallDurationSeconds: 180,
  dailyCallLimit: 100,
};

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  const response = await fetch(
    "/api/proxy/voice-campaigns" + path,
    {
      ...init,
      headers,
      cache: "no-store",
      credentials: "same-origin",
    },
  );

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(
      typeof result?.message === "string"
        ? result.message
        : "Voice campaign request failed.",
    );
  }

  return result.data as T;
}

function scopePath(organizationId?: string) {
  if (organizationId === undefined) return "";

  if (!/^[a-f0-9]{24}$/i.test(organizationId)) {
    throw new Error("Select a valid organization.");
  }

  return "/admin/" + encodeURIComponent(organizationId);
}

function campaignPath(
  campaignId: string,
  organizationId?: string,
) {
  return scopePath(organizationId) +
    "/" + encodeURIComponent(campaignId);
}

function jsonRequest(
  method: "POST" | "PATCH" | "DELETE",
  body: unknown = {},
): RequestInit {
  return {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  };
}

export function listVoiceCampaigns(
  page = 1,
  organizationId?: string,
  signal?: AbortSignal,
) {
  return request<VoiceCampaignList>(
    scopePath(organizationId) + "?page=" + page,
    { signal },
  );
}

export function listAllAdminVoiceCampaigns(
  page = 1,
  signal?: AbortSignal,
) {
  return request<VoiceCampaignList>(
    "/admin/all?page=" + page,
    { signal },
  );
}

export function createVoiceCampaign(
  input: VoiceCampaignInput,
  organizationId?: string,
) {
  return request<VoiceCampaign>(
    scopePath(organizationId),
    jsonRequest("POST", input),
  );
}

export function getVoiceCampaign(
  campaignId: string,
  organizationId?: string,
  signal?: AbortSignal,
) {
  return request<VoiceCampaignDetails>(
    campaignPath(campaignId, organizationId),
    { signal },
  );
}

export function updateVoiceCampaign(
  campaignId: string,
  changes: Partial<VoiceCampaignInput>,
  organizationId?: string,
) {
  const editableChanges = { ...changes };
  delete editableChanges.executionMode;

  return request<VoiceCampaign>(
    campaignPath(campaignId, organizationId),
    jsonRequest("PATCH", editableChanges),
  );
}

export function deleteVoiceCampaign(
  campaignId: string,
  organizationId?: string,
) {
  return request<{ _id: string }>(
    campaignPath(campaignId, organizationId),
    jsonRequest("DELETE"),
  );
}

export function listVoiceCampaignContacts(
  page = 1,
  search = "",
  organizationId?: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    page: String(page),
    search,
  });

  return request<VoiceCampaignContactList>(
    scopePath(organizationId) +
      "/contacts?" + params.toString(),
    { signal },
  );
}

export function listVoiceCampaignRecipients(
  campaignId: string,
  page = 1,
  organizationId?: string,
  signal?: AbortSignal,
) {
  return request<VoiceCampaignRecipientList>(
    campaignPath(campaignId, organizationId) +
      "/recipients?page=" + page,
    { signal },
  );
}

export function addVoiceCampaignRecipients(
  campaignId: string,
  contactIds: string[],
  organizationId?: string,
) {
  return request<AddVoiceRecipientsResult>(
    campaignPath(campaignId, organizationId) +
      "/recipients",
    jsonRequest("POST", { contactIds }),
  );
}

export function removeVoiceCampaignRecipient(
  campaignId: string,
  recipientId: string,
  organizationId?: string,
) {
  return request<{ _id: string }>(
    campaignPath(campaignId, organizationId) +
      "/recipients/" + encodeURIComponent(recipientId),
    jsonRequest("DELETE"),
  );
}

export interface StartVoiceCampaignResult {
  campaignId: string;
  runId: string;
  runNumber: number;
  mode: VoiceCampaignExecutionMode;
  status: "queued";
  totalRecipients: number;
  liveCallingEnabled: boolean;
}

export function startVoiceCampaign(
  campaignId: string,
  organizationId?: string,
  mode: VoiceCampaignExecutionMode = "dry_run",
) {
  return request<StartVoiceCampaignResult>(
    campaignPath(campaignId, organizationId) + "/start",
    jsonRequest("POST", {
      mode,
      confirmed: true,
    }),
  );
}

export type VoiceCampaignRunStatus =
  | "queued"
  | "running" | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export type VoiceRunRecipientStatus =
  | "pending"
  | "processing"
  | "simulated"
  | "completed"
  | "skipped"
  | "failed"
  | "cancelled";

export interface VoiceCampaignRun {
  _id: string;
  organization: string;
  campaign: string;
  runNumber: number;
  mode: VoiceCampaignExecutionMode;
  status: VoiceCampaignRunStatus;
  totalRecipients: number;
  eligibleCount: number;
  completedCount?: number;
  actualCallCount?: number;
  simulatedCount: number;
  skippedCount: number;
  failedCount: number;
  cancelledCount?: number;
  pausedAt?: string | null;
  resumedAt?: string | null;
  cancelledAt?: string | null;
  pauseCount?: number;
  nextExecutionAt?: string | null;
  deferredAt?: string | null;
  deferralReason?: string;
  startedAt: string | null;
  completedAt: string | null;
  lastError: string;
  triggeredBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceCampaignRunList {
  runs: VoiceCampaignRun[];
  total: number;
  page: number;
  pageSize: number;
}

export interface VoiceCampaignRunDetails {
  campaign: {
    _id: string;
    name: string;
    status: VoiceCampaignStatus;
    provider: string;
    executionMode: VoiceCampaignExecutionMode;
  };
  run: VoiceCampaignRun;
  liveCallingEnabled: boolean;
}

export interface VoiceRunRecipient {
  _id: string;
  organization: string;
  campaign: string;
  run: string;
  recipient: string;
  contact: string;
  name: string;
  phoneNumber: string;
  mode: VoiceCampaignExecutionMode;
  provider: string;
  status: VoiceRunRecipientStatus;
  outcome: string;
  attempts: number;
  retryCount?: number;
  nextAttemptAt?: string | null;
  lastAttemptAt?: string | null;
  lastCallStatus?: string;
  durationSeconds: number;
  conversation: string | null;
  startedAt: string | null;
  completedAt: string | null;
  skipReason: string;
  errorMessage: string;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceRunRecipientList {
  recipients: VoiceRunRecipient[];
  total: number;
  page: number;
  pageSize: number;
  status: VoiceRunRecipientStatus | "all";
}

export function listVoiceCampaignRuns(
  campaignId: string,
  page = 1,
  organizationId?: string,
  signal?: AbortSignal,
) {
  return request<VoiceCampaignRunList>(
    campaignPath(campaignId, organizationId) +
      "/runs?page=" + page,
    { signal },
  );
}

export function getVoiceCampaignRun(
  campaignId: string,
  runId: string,
  organizationId?: string,
  signal?: AbortSignal,
) {
  return request<VoiceCampaignRunDetails>(
    campaignPath(campaignId, organizationId) +
      "/runs/" + encodeURIComponent(runId),
    { signal },
  );
}

export function listVoiceRunRecipients(
  campaignId: string,
  runId: string,
  page = 1,
  status: VoiceRunRecipientStatus | "all" = "all",
  organizationId?: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    page: String(page),
    status,
  });

  return request<VoiceRunRecipientList>(
    campaignPath(campaignId, organizationId) +
      "/runs/" +
      encodeURIComponent(runId) +
      "/recipients?" +
      params.toString(),
    { signal },
  );
}

export function retriggerVoiceCampaign(
  campaignId: string,
  organizationId?: string,
  mode: VoiceCampaignExecutionMode = "dry_run",
) {
  return request<StartVoiceCampaignResult>(
    campaignPath(campaignId, organizationId) + "/retrigger",
    jsonRequest("POST", {
      mode,
      confirmed: true,
    }),
  );
}

export interface ScheduleVoiceCampaignResult {
  campaignId: string;
  status: "scheduled";
  scheduledAt: string;
  timezone: "Asia/Kolkata";
  totalRecipients: number;
  mode: VoiceCampaignExecutionMode;
  liveCallingEnabled: boolean;
}

export interface CancelVoiceScheduleResult {
  campaignId: string;
  status: "draft";
  scheduledAt: null;
  liveCallingEnabled: boolean;
}

export function scheduleVoiceCampaign(
  campaignId: string,
  scheduledAt: string,
  organizationId?: string,
  mode: VoiceCampaignExecutionMode = "dry_run",
) {
  return request<ScheduleVoiceCampaignResult>(
    campaignPath(campaignId, organizationId) + "/schedule",
    jsonRequest("POST", {
      mode,
      confirmed: true,
      scheduledAt,
    }),
  );
}

export function cancelVoiceCampaignSchedule(
  campaignId: string,
  organizationId?: string,
) {
  return request<CancelVoiceScheduleResult>(
    campaignPath(campaignId, organizationId) + "/cancel-schedule",
    jsonRequest("POST", {
      confirmed: true,
    }),
  );
}


export type VoiceCampaignControlAction =
  | "pause"
  | "resume"
  | "cancel";

export interface VoiceCampaignControlResult {
  campaignId: string;
  runId: string;
  runNumber: number;
  action: VoiceCampaignControlAction;
  campaignStatus: "running" | "paused" | "cancelled";
  runStatus: "queued" | "running" | "paused" | "cancelled";
  controlPending?: boolean;
  totalRecipients: number;
  simulatedCount: number;
  skippedCount: number;
  failedCount: number;
  cancelledCount: number;
  liveCallingEnabled: boolean;
}

export function controlVoiceCampaign(
  campaignId: string,
  action: VoiceCampaignControlAction,
  organizationId?: string
) {
  return request<VoiceCampaignControlResult>(
    campaignPath(campaignId, organizationId) + "/" + action,
    jsonRequest("POST", { confirmed: true })
  );
}
