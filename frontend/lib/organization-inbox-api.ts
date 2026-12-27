const BASE = "/api/proxy/organization-inbox";

export interface InboxMessage {
  _id: string;
  recipient: string;
  sender?: string;
  direction: "incoming" | "outgoing";
  messageType?: string;
  textBody?: string;
  templateName?: string;
  templateLanguage?: string;
  status?: string;
  receivedAt?: string;
  agentReadAt?: string;
  createdAt: string;
}

export interface InboxConversation {
  contactWaId: string;
  contactName?: string;
  messageCount: number;
  unreadCount: number;
  latestInboundAt?: string;
  lastMessage: InboxMessage;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data) {
    throw new Error(
      data?.message || `Request failed (${response.status})`,
    );
  }

  return data as T;
}

const query = (accountId: string) =>
  `?accountId=${encodeURIComponent(accountId)}`;

const contactPath = (contact: string) =>
  `/conversations/${encodeURIComponent(contact)}`;

export const inboxApi = {
  conversations: (accountId: string) =>
    request<{
      success: boolean;
      conversations: InboxConversation[];
    }>(`/conversations${query(accountId)}&repliedOnly=true`),

  messages: (accountId: string, contact: string) =>
    request<{
      success: boolean;
      messages: InboxMessage[];
    }>(
      `${contactPath(contact)}/messages${query(accountId)}`,
    ),

  markRead: (accountId: string, contact: string) =>
    request<{ success: boolean; updatedCount: number }>(
      `${contactPath(contact)}/read${query(accountId)}`,
      { method: "PATCH" },
    ),

  reply: (accountId: string, contact: string, text: string) =>
    request<{ success: boolean; message: InboxMessage }>(
      `${contactPath(contact)}/reply${query(accountId)}`,
      {
        method: "POST",
        body: JSON.stringify({ text }),
      },
    ),
};

export interface SendInboxTemplateInput {
  templateName: string;
  languageCode: string;
  templateVariables: string[];
  headerTextVariables: string[];
  headerImageUrl: string;
}

export async function sendInboxTemplate(
  accountId: string,
  contact: string,
  input: SendInboxTemplateInput,
) {
  return request<{
    success: boolean;
    message: InboxMessage;
  }>(
    `${contactPath(contact)}/send-template${query(accountId)}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}


export const organizationInboxApi = {
  ...inboxApi,
  accounts: () =>
    request<{
      success: boolean;
      accounts: import("./whatsapp-account-api").WhatsAppAccount[];
      total: number;
    }>("/accounts"),
};
