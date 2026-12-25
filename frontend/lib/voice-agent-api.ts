export const voiceLanguages = {
  "hi-en": "Hindi + English",
  hi: "Hindi",
  en: "English",
  gu: "Gujarati",
} as const;

export const voicePurposes = {
  "cod-confirmation": "COD order confirmation",
  "customer-support": "Customer support",
  "lead-qualification": "Lead qualification",
  feedback: "Customer feedback",
  custom: "Custom",
} as const;

export type VoiceAgentInput = {
  name: string;
  language: keyof typeof voiceLanguages;
  purpose: keyof typeof voicePurposes;
  openingMessage: string;
  instructions: string;
};

export type VoiceAgent = VoiceAgentInput & {
  _id: string;
  organization?: string;
  organizationName?: string;
  organizationStatus?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type VoiceAgentList = {
  agents: VoiceAgent[];
  total: number;
  page: number;
  pageSize: number;
  canManage: boolean;
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  const response = await fetch("/api/proxy/voice-agents" + path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    headers,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(typeof result?.message === "string" ? result.message : "Voice AI request failed.");
  }
  return result.data as T;
}

function scopePath(organizationId?: string) {
  if (organizationId === undefined) return "";
  if (!/^[a-f0-9]{24}$/i.test(organizationId)) throw new Error("Select a valid organization.");
  return "/admin/" + encodeURIComponent(organizationId);
}

export function listVoiceAgents(page = 1, signal?: AbortSignal, organizationId?: string) {
  return request<VoiceAgentList>(scopePath(organizationId) + `?page=${page}`, { signal });
}

export function listAllAdminVoiceAgents(
  page = 1,
  signal?: AbortSignal,
) {
  return request<VoiceAgentList>(
    "/admin/all?page=" + page,
    { signal },
  );
}

export function createVoiceAgent(input: VoiceAgentInput, organizationId?: string) {
  return request<{ _id: string }>(scopePath(organizationId), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function updateVoiceAgent(id: string, changes: Partial<VoiceAgentInput> & { isActive?: boolean }, organizationId?: string) {
  return request<VoiceAgent>(scopePath(organizationId) + "/" + encodeURIComponent(id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}


export type VoiceTestSession = {
  clientSecret: string;
  expiresAt: number;
  model: string;
  voice: string;
};

export function createVoiceTestSession(
  agentId: string,
  organizationId: string,
) {
  return request<VoiceTestSession>(
    scopePath(organizationId) +
    "/" + encodeURIComponent(agentId) +
    "/test-session",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Voice-Test": "1",
      },
      body: JSON.stringify({}),
    },
  );
}


export type GeminiVoiceMessage = {
  role: "user" | "model";
  text: string;
};

export type GeminiVoiceReply = {
  reply: string;
  model: string;
  language: string;
};

export function generateGeminiVoiceReply(
  agentId: string,
  organizationId: string,
  message: string,
  history: GeminiVoiceMessage[] = [],
  signal?: AbortSignal,
) {
  return request<GeminiVoiceReply>(
    scopePath(organizationId) +
    "/" + encodeURIComponent(agentId) +
    "/test-chat",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Voice-Test": "1",
      },
      body: JSON.stringify({
        message,
        history: history.slice(-20),
      }),
      signal,
    },
  );
}


export type VoiceConversationProvider = "gemini" | "openai";

export type VoiceConversationStatus =
  | "completed"
  | "failed"
  | "cancelled";

export type VoiceConversationMessage = {
  role: "user" | "assistant";
  text: string;
  timestamp?: string;
};

export interface VoiceConversation {
  _id: string;
  organization: string;
  organizationName?: string;
  organizationStatus?: string;
  voiceAgent: {
    _id: string;
    name: string;
    purpose: string;
  } | string | null;
  provider: string;
  model: string;
  channel: string;
  direction: string;
  language: string;
  status: string;
  outcome: string;
  messages?: VoiceConversationMessage[];
  summary: string;
  sentiment?: "positive" | "neutral" | "negative" | "mixed" | "unknown";
  followUpRequired?: boolean;
  followUpReason?: string;
  keyPoints?: string[];
  analysisStatus?: "pending" | "processing" | "completed" | "failed" | "skipped";
  analysisError?: string;
  analysisAttempts?: number;
  analysisProvider?: string;
  analysisModel?: string;
  analyzedAt?: string | null;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  createdAt: string;
  errorMessage?: string;
}

export interface VoiceConversationList {
  conversations: VoiceConversation[];
  total: number;
  page: number;
  pageSize: number;
}

function conversationPath(organizationId: string) {
  return scopePath(organizationId) + "/conversations";
}

export function startVoiceConversation(
  organizationId: string,
  voiceAgentId: string,
  provider: VoiceConversationProvider,
  consent: boolean,
) {
  return request<{
    _id: string;
    startedAt: string;
  }>(
    conversationPath(organizationId) + "/start",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        voiceAgentId,
        provider,
        consent,
      }),
    },
  );
}

export function saveVoiceConversationMessage(
  organizationId: string,
  conversationId: string,
  role: "user" | "assistant",
  text: string,
) {
  return request<{ _id: string }>(
    conversationPath(organizationId) +
      "/" + encodeURIComponent(conversationId) +
      "/messages",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, text }),
    },
  );
}

export function endVoiceConversation(
  organizationId: string,
  conversationId: string,
  status: VoiceConversationStatus = "completed",
  errorMessage = "",
) {
  return request<{
    _id: string;
    status: string;
    durationSeconds: number;
  }>(
    conversationPath(organizationId) +
      "/" + encodeURIComponent(conversationId) +
      "/end",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        errorMessage: errorMessage.slice(0, 500),
      }),
    },
  );
}

export function getAllAdminVoiceConversations(
  page = 1,
) {
  return request<VoiceConversationList>(
    "/admin/all/conversations?page=" +
      encodeURIComponent(String(page)),
  );
}

export function getVoiceConversations(
  organizationId: string,
  page = 1,
) {
  return request<VoiceConversationList>(
    conversationPath(organizationId) +
      "?page=" + encodeURIComponent(String(page)),
  );
}

export function getVoiceConversation(
  organizationId: string,
  conversationId: string,
) {
  return request<VoiceConversation>(
    conversationPath(organizationId) +
      "/" + encodeURIComponent(conversationId),
  );
}


export function retryVoiceConversationAnalysis(
  organizationId: string,
  conversationId: string,
) {
  return request<{ _id: string; message: string }>(
    conversationPath(organizationId) +
      "/" + encodeURIComponent(conversationId) +
      "/retry-analysis",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    },
  );
}


export type GeminiLiveSession = {
  token: string;
  model: string;
  voice: string;
  apiVersion: string;
  expiresAt: string;
  maxDurationSeconds: number;
};

export function createGeminiLiveSession(
  agentId: string,
  organizationId: string,
  signal?: AbortSignal,
) {
  return request<GeminiLiveSession>(
    scopePath(organizationId) +
      "/" + encodeURIComponent(agentId) +
      "/test-live-session",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Voice-Test": "1",
      },
      body: JSON.stringify({}),
      signal,
    },
  );
}
