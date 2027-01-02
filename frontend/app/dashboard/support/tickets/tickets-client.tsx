"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LifeBuoy, Loader2, Plus, RefreshCw, Send, X } from "lucide-react";
import {
  createSupportTicket,
  getSupportTickets,
  getSupportTicket,
  replyToSupportTicket,
  type SupportTicket,
  type TicketMessage,
  type TicketCategory,
} from "@/lib/support-ticket-api";

const categories: { value: TicketCategory; label: string }[] = [
  { value: "whatsapp-api", label: "WhatsApp API" },
  { value: "campaign", label: "Campaign" },
  { value: "template", label: "Template" },
  { value: "message-delivery", label: "Message Delivery" },
  { value: "billing", label: "Billing" },
  { value: "account", label: "Account" },
  { value: "technical", label: "Technical" },
  { value: "other", label: "Other" },
];

function formatLabel(value: string) {
  return value.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OrganizationTicketsClient() {
  const [canWrite, setCanWrite] = useState(false);
  const [permissionsLoading, setPermissionsLoading] = useState(true);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TicketCategory>("technical");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchLoadTickets = useCallback((active: () => boolean = () => true) => {
    return (getSupportTickets()).then(async (result: Awaited<ReturnType<typeof getSupportTickets>>) => {
      if (!active()) return;
      setTickets(result.tickets);
    }).catch((err: unknown) => {
      if (!active()) return;
      setError(err instanceof Error ? err.message : "Failed to load tickets");
    }).finally(() => {
      if (!active()) return;
      setLoading(false);
    });
  }, []);

  function loadTickets() {
    setLoading(true);
    setError("");
    return fetchLoadTickets();
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadPermissions() {
      try {
        const response = await fetch("/api/proxy/auth/me", {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("Authentication required");

        const data = await response.json();
        const role = data.user?.role;

        if (!controller.signal.aborted) {
          setCanWrite(
            data.user?.status === "active" &&
            (role === "organization-admin" ||
             role === "campaign-manager")
          );
        }
      } catch {
        if (!controller.signal.aborted) setCanWrite(false);
      } finally {
        if (!controller.signal.aborted) setPermissionsLoading(false);
      }
    }

    void loadPermissions();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let active = true;
    void fetchLoadTickets(() => active);
    return () => { active = false; };
  }, [fetchLoadTickets]);

  async function openTicket(id: string) {
    try {
      setDetailLoading(true);
      setSelected(null);
      setMessages([]);
      setReply("");
      setError("");

      const result = await getSupportTicket(id);
      setSelected(result.ticket);
      setMessages(result.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ticket");
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !canWrite || permissionsLoading) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const result = await createSupportTicket({
        subject: subject.trim(),
        description: description.trim(),
        category,
      });

      setShowCreate(false);
      setSubject("");
      setDescription("");
      setCategory("technical");
      setSuccess("Support ticket created successfully.");

      await loadTickets();
      await openTicket(result.ticket._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create ticket");
    } finally {
      setSaving(false);
    }
  }

  async function handleReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !reply.trim() || saving || !canWrite || permissionsLoading) return;

    try {
      setSaving(true);
      setError("");

      await replyToSupportTicket(selected._id, reply.trim());
      setReply("");
      await openTicket(selected._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <LifeBuoy className="h-6 w-6 text-[#00A878]" />
            Support Tickets
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Get help from the SurelySend support team.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => void loadTickets()}
            className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          {canWrite && !permissionsLoading && <button
            onClick={() => {
              setError("");
              setSuccess("");
              setShowCreate(true);
            }}
            className="flex items-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-medium text-white"
          >
            <Plus className="h-4 w-4" />
            Create Ticket
          </button>}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div role="status" className="rounded-lg border border-gray-200 bg-white p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="rounded-xl border bg-white">
        {loading ? (
          <div className="flex justify-center p-12">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center">
            <LifeBuoy className="mx-auto mb-3 h-10 w-10 text-gray-300" />
            <p className="font-medium">No support tickets yet</p>
            <p className="mt-1 text-sm text-gray-500">
              Create a ticket whenever you need assistance.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {tickets.map(ticket => (
              <button
                key={ticket._id}
                onClick={() => void openTicket(ticket._id)}
                className="flex w-full flex-wrap items-center justify-between gap-3 p-5 text-left hover:bg-gray-50"
              >
                <div>
                  <p className="text-xs font-semibold text-[#00A878]">
                    {ticket.ticketNumber}
                  </p>
                  <p className="mt-1 font-medium">{ticket.subject}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {formatLabel(ticket.category)} · {formatDate(ticket.createdAt)}
                  </p>
                </div>
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium">
                  {formatLabel(ticket.status)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {showCreate && canWrite && !permissionsLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="customer-create-title" className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 id="customer-create-title" className="text-xl font-semibold">
                Create Support Ticket
              </h2>
              <button aria-label="Close" onClick={() => setShowCreate(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <label className="block text-sm font-medium">
                Category
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as TicketCategory)}
                  className="mt-1 w-full rounded-lg border p-3"
                >
                  {categories.map(item => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Subject
                <input
                  required
                  minLength={3}
                  maxLength={200}
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-3"
                  placeholder="What do you need help with?"
                />
              </label>

              <label className="block text-sm font-medium">
                Description
                <textarea
                  required
                  minLength={5}
                  maxLength={10000}
                  rows={5}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-3"
                  placeholder="Describe your issue..."
                />
              </label>

              <button
                disabled={saving}
                type="submit"
                className="w-full rounded-lg bg-[#00A878] py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Creating..." : "Submit Ticket"}
              </button>
            </form>
          </div>
        </div>
      )}

      {(selected || detailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white">
            <div className="flex items-center justify-between border-b p-5">
              <h2 className="font-semibold">Ticket Conversation</h2>
              <button
                aria-label="Close conversation"
                onClick={() => {
                  setSelected(null);
                  setMessages([]);
                  setReply("");
                }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading || !selected ? (
              <div className="flex flex-1 justify-center p-12">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <>
                <div className="space-y-2 border-b p-5">
                  <p className="text-xs font-semibold text-[#00A878]">
                    {selected.ticketNumber}
                  </p>
                  <h3 className="font-semibold">{selected.subject}</h3>
                  <p className="text-xs text-gray-500">
                    Status: {formatLabel(selected.status)}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">
                    {selected.description}
                  </p>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-5">
                  {messages.length === 0 && (
                    <p className="text-sm text-gray-500">
                      No replies yet.
                    </p>
                  )}

                  {messages.map(message => (
                    <div key={message._id} className="rounded-lg bg-gray-50 p-4">
                      <p className="mb-2 text-xs text-gray-500">
                        {typeof message.sender === "string"
                          ? "User"
                          : message.sender.name}
                        {" · "}
                        {formatDate(message.createdAt)}
                      </p>
                      <p className="whitespace-pre-wrap text-sm">
                        {message.message}
                      </p>
                    </div>
                  ))}
                </div>

                {canWrite && !permissionsLoading && <form onSubmit={handleReply} className="border-t p-5">
                  <textarea
                    value={reply}
                    onChange={e => setReply(e.target.value)}
                    disabled={selected.status === "closed"}
                    maxLength={10000}
                    rows={3}
                    placeholder={
                      selected.status === "closed"
                        ? "This ticket is closed."
                        : "Write your reply..."
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={saving || !reply.trim() || selected.status === "closed"}
                    className="mt-3 flex items-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {saving ? "Sending..." : "Send Reply"}
                  </button>
                </form>}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
