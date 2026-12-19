const TICKETS_URL = "/api/proxy/support/tickets";

export type TicketStatus =
  | "open"
  | "in-progress"
  | "waiting-for-customer"
  | "resolved"
  | "closed";

export type TicketPriority =
  | "low"
  | "medium"
  | "high"
  | "urgent";

export type TicketCategory =
  | "whatsapp-api"
  | "campaign"
  | "template"
  | "message-delivery"
  | "billing"
  | "account"
  | "technical"
  | "other";

export interface TicketUser {
  _id: string;
  name: string;
  email: string;
}

export interface SupportTicket {
  _id: string;
  ticketNumber: string;
  organization: string | {
    _id: string;
    name: string;
  };
  createdBy: string | TicketUser;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo: string | TicketUser | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
}

export interface TicketMessage {
  _id: string;
  ticket: string;
  sender: string | TicketUser;
  message: string;
  isInternalNote: boolean;
  createdAt: string;
}

async function ticketRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${TICKETS_URL}${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.message || `Request failed (${response.status})`,
    );
  }

  return result as T;
}

export async function getSupportTickets() {
  return ticketRequest<{
    success: boolean;
    tickets: SupportTicket[];
    total: number;
  }>("");
}

export async function getSupportTicket(id: string) {
  return ticketRequest<{
    success: boolean;
    ticket: SupportTicket;
    messages: TicketMessage[];
  }>(`/${encodeURIComponent(id)}`);
}

export async function createSupportTicket(data: {
  subject: string;
  description: string;
  category: TicketCategory;
  organizationId?: string;
}) {
  return ticketRequest<{
    success: boolean;
    message: string;
    ticket: SupportTicket;
  }>("", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function replyToSupportTicket(
  id: string,
  message: string,
  isInternalNote = false,
) {
  return ticketRequest<{
    success: boolean;
    message: string;
    reply: TicketMessage;
  }>(`/${encodeURIComponent(id)}/messages`, {
    method: "POST",
    body: JSON.stringify({ message, isInternalNote }),
  });
}

export async function updateSupportTicket(
  id: string,
  data: {
    status?: TicketStatus;
    priority?: TicketPriority;
    assignedTo?: string | null;
  },
) {
  return ticketRequest<{
    success: boolean;
    message: string;
    ticket: SupportTicket;
  }>(`/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}
