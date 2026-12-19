const API_URL = "/api/proxy/whatsapp-qr-connections";

export type QrConnectionStatus =
  | "disconnected"
  | "connecting"
  | "qr-ready"
  | "connected"
  | "error";

export interface QrConnection {
  _id: string;
  name: string;
  provider: "qr-session";
  status: QrConnectionStatus;
  displayPhoneNumber?: string;
  pushName?: string;
  createdAt: string;
}

export interface QrSession {
  status: QrConnectionStatus;
  phone: string | null;
  name: string | null;
  lastError: string | null;
  updatedAt: string;
  qrAvailable: boolean;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || `Request failed (${response.status})`
    );
  }

  return result as T;
}

const orgQuery = (organizationId?: string) =>
  organizationId
    ? `?organization=${encodeURIComponent(organizationId)}`
    : "";

export const whatsAppQrApi = {
  list: (organizationId?: string) =>
    request<{
      success: boolean;
      connections: QrConnection[];
    }>(orgQuery(organizationId)),

  create: (name: string, organizationId?: string) =>
    request<{
      success: boolean;
      connection: QrConnection;
    }>("", {
      method: "POST",
      body: JSON.stringify({ name, ...(organizationId ? { organization: organizationId } : {}) }),
    }),

  start: (id: string, organizationId?: string) =>
    request<{
      success: boolean;
      connectionId: string;
      status: QrConnectionStatus;
      qrAvailable: boolean;
    }>(`/${encodeURIComponent(id)}/start${orgQuery(organizationId)}`, {
      method: "POST",
    }),

  status: (id: string, organizationId?: string) =>
    request<{
      success: boolean;
      connectionId: string;
      session: QrSession;
    }>(`/${encodeURIComponent(id)}/status${orgQuery(organizationId)}`),

  qr: (id: string, organizationId?: string) =>
    request<{
      success: boolean;
      qr: string;
    }>(`/${encodeURIComponent(id)}/qr${orgQuery(organizationId)}`),

  sendTest: (
    id: string,
    to: string,
    text: string,
    organizationId?: string,
  ) =>
    request<{
      success: boolean;
      messageId: string;
      recipient: string;
      status: string;
    }>(`/${encodeURIComponent(id)}/send-test${orgQuery(organizationId)}`, {
      method: "POST",
      body: JSON.stringify({ to, text }),
    }),

  sendImage: (
    id: string,
    to: string,
    imageUrl: string,
    caption: string,
    organizationId?: string,
  ) =>
    request<{
      success: boolean;
      messageId: string;
      recipient: string;
      status: string;
      type: string;
    }>(`/${encodeURIComponent(id)}/send-image${orgQuery(organizationId)}`, {
      method: "POST",
      body: JSON.stringify({ to, imageUrl, caption }),
    }),

  remove: (id: string, organizationId?: string) =>
    request<{
      success: boolean;
      message: string;
    }>(`/${encodeURIComponent(id)}${orgQuery(organizationId)}`, {
      method: "DELETE",
    }),
};
