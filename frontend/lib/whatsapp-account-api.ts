const API_URL = "/api/proxy";

export type WhatsAppAccountStatus =
  | "pending"
  | "connected"
  | "disconnected"
  | "error";

export interface WhatsAppAccountOrganization {
  _id: string;
  name: string;
  slug: string;
  status: string;
}

export interface WhatsAppAccount {
  _id: string;
  organization: WhatsAppAccountOrganization | string;
  metaAppConnection?: string | null;
  name: string;
  provider: "meta-cloud-api";
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string;
  verifiedName?: string;
  qualityRating?: string;
  status: WhatsAppAccountStatus;
  tokenExpiresAt?: string | null;
  webhookSubscribed: boolean;
  webhookVerifiedAt?: string | null;
  lastConnectedAt?: string | null;
  lastError?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWhatsAppAccountInput {
  organization: string;
  metaAppConnection: string;
  name: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string;
  verifiedName?: string;
  qualityRating?: string;
  accessToken?: string;
}

export type UpdateWhatsAppAccountInput = Partial<CreateWhatsAppAccountInput>;

export interface WhatsAppAccountsListResponse {
  success: boolean;
  accounts: WhatsAppAccount[];
  total: number;
}

export interface WhatsAppAccountResponse {
  success: boolean;
  message?: string;
  account: WhatsAppAccount;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(`Unexpected server response (${response.status})`);
  }

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || `API request failed (${response.status})`,
    );
  }

  return result as T;
}

export const whatsAppAccountApi = {
  list: (organizationId?: string) => {
    const query = organizationId
      ? `?organization=${encodeURIComponent(organizationId)}`
      : "";

    return request<WhatsAppAccountsListResponse>(`/whatsapp-accounts${query}`);
  },

  get: (id: string) =>
    request<WhatsAppAccountResponse>(
      `/whatsapp-accounts/${encodeURIComponent(id)}`,
    ),

  create: (input: CreateWhatsAppAccountInput) =>
    request<WhatsAppAccountResponse>("/whatsapp-accounts", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  update: (id: string, input: UpdateWhatsAppAccountInput) =>
    request<WhatsAppAccountResponse>(
      `/whatsapp-accounts/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    ),

  changeStatus: (id: string, status: WhatsAppAccountStatus) =>
    request<WhatsAppAccountResponse>(
      `/whatsapp-accounts/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
    ),

  remove: (id: string) =>
    request<{ success: boolean; message: string }>(
      `/whatsapp-accounts/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      },
    ),

  verify: (id: string) =>
    request<WhatsAppAccountResponse>(
      `/whatsapp-accounts/${encodeURIComponent(id)}/verify`,
      {
        method: "POST",
      },
    ),

  syncWebhook: (id: string) =>
    request<WhatsAppAccountResponse>(
      `/whatsapp-accounts/${encodeURIComponent(id)}/sync-webhook`,
      {
        method: "POST",
      },
    ),
};

export interface WhatsAppTemplateComponent {
  type: string;
  format?: string;
  text?: string;
  example?: {
    header_text?: string[];
    body_text?: string[][];
    header_handle?: string[];
  };
  buttons?: Array<{
    type: string;
    text: string;
    url?: string;
    phone_number?: string;
  }>;
}

export interface ApprovedWhatsAppTemplate {
  components: WhatsAppTemplateComponent[];
  id: string;
  name: string;
  language: string;
  category: string;
  status: string;
}

export async function getApprovedWhatsAppTemplates(accountId: string) {
  const API_URL =
    "/api/proxy";

  const response = await fetch(
    `${API_URL}/whatsapp-accounts/${encodeURIComponent(accountId)}/templates`,
    { credentials: "include", cache: "no-store" }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Unable to load templates");
  }

  return result as {
    success: boolean;
    templates: ApprovedWhatsAppTemplate[];
  };
}
