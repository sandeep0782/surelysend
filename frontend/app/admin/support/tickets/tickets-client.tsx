"use client";

import CreateTicket from "./create-ticket";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LifeBuoy,
  Search,
  RefreshCw,
  Send,
  MessageSquare,
  Loader2,
} from "lucide-react";
import {
  getSupportTickets,
  getSupportTicket,
  replyToSupportTicket,
  updateSupportTicket,
  type SupportTicket,
  type TicketMessage,
  type TicketStatus,
  type TicketPriority,
} from "@/lib/support-ticket-api";

const statuses: TicketStatus[] = [
  "open",
  "in-progress",
  "waiting-for-customer",
  "resolved",
  "closed",
];

const priorities: TicketPriority[] = [
  "low", "medium", "high", "urgent",
];

const formatLabel = (value: string) =>
  value.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());

const dateLabel = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const organizationName = (ticket: SupportTicket) =>
  typeof ticket.organization === "string"
    ? ticket.organization
    : ticket.organization.name;

const senderName = (sender: TicketMessage["sender"]) =>
  typeof sender === "string" ? "User" : sender.name;

export default function TicketsClient() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reply, setReply] = useState("");
  const [internalNote, setInternalNote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fetchLoadTickets = useCallback((active: () => boolean = () => true) => {
    return (getSupportTickets()).then(async (data: Awaited<ReturnType<typeof getSupportTickets>>) => {
      if (!active()) return;
      setTickets(data.tickets);
    }).catch((err: unknown) => {
      if (!active()) return;
      setError(err instanceof Error ? err.message : "Unable to load tickets");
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

  const fetchLoadDetail = useCallback((id: string, active: () => boolean = () => true) => {
    return (getSupportTicket(id)).then(async (data: Awaited<ReturnType<typeof getSupportTicket>>) => {
      if (!active()) return;
      setSelected(data.ticket);
      setMessages(data.messages);
    }).catch((err: unknown) => {
      if (!active()) return;
      setError(err instanceof Error ? err.message : "Unable to load ticket");
    }).finally(() => {
      if (!active()) return;
      setDetailLoading(false);
    });
  }, []);

  function loadDetail(id: string) {
    setDetailLoading(true);
    setError("");
    return fetchLoadDetail(id);
  }

  useEffect(() => {
    let active = true;
    void fetchLoadTickets(() => active);
    return () => { active = false; };
  }, [fetchLoadTickets]);

  const [previousLoadDetailInputs, setPreviousLoadDetailInputs] = useState<readonly unknown[] | null>(null);
  const loadDetailInputs = [selectedId];
  if (previousLoadDetailInputs === null || loadDetailInputs.some((value,index) => !Object.is(value, previousLoadDetailInputs[index]))) {
    setPreviousLoadDetailInputs(loadDetailInputs);
    if (selectedId) { setDetailLoading(true); setError(""); }
  }

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    void fetchLoadDetail(selectedId, () => active);
    return () => { active = false; };
  }, [fetchLoadDetail, selectedId]);

  const filtered = useMemo(() => {
    return tickets.filter(ticket => {
      const matchesStatus =
        statusFilter === "all" || ticket.status === statusFilter;

      const query = search.toLowerCase();
      const matchesSearch = [
        ticket.ticketNumber,
        ticket.subject,
        organizationName(ticket),
      ].some(value => value.toLowerCase().includes(query));

      return matchesStatus && matchesSearch;
    });
  }, [tickets, search, statusFilter]);

  async function changeTicket(
    data: { status?: TicketStatus; priority?: TicketPriority },
  ) {
    if (!selectedId) return;

    try {
      setSaving(true);
      setError("");
      await updateSupportTicket(selectedId, data);
      await Promise.all([loadTickets(), loadDetail(selectedId)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  async function sendReply() {
    if (!selectedId || !reply.trim() || saving) return;

    try {
      setSaving(true);
      setError("");
      await replyToSupportTicket(selectedId, reply.trim(), internalNote);
      setReply("");
      setInternalNote(false);
      await loadDetail(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reply failed");
    } finally {
      setSaving(false);
    }
  }

  const cardClass = "rounded-xl border border-[#E8E8EB] bg-white p-5";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#202027]">
            <LifeBuoy className="h-6 w-6 text-[#00A878]" />
            Support Tickets
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage customer organization support requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CreateTicket onCreated={() => void loadTickets()} />
        <button
          onClick={() => void loadTickets()}
          className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm hover:bg-gray-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Total Tickets", tickets.length],
          ["Open", tickets.filter(t => t.status === "open").length],
          ["In Progress", tickets.filter(t => t.status === "in-progress").length],
          ["Resolved", tickets.filter(t => t.status === "resolved").length],
        ].map(([label, value]) => (
          <div key={label} className={cardClass}>
            <p className="text-sm text-gray-500">{label}</p>
            <p className="mt-2 text-3xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className={cardClass}>
        <div className="mb-4 flex flex-wrap gap-3">
          <div className="flex min-w-52 flex-1 items-center gap-2 rounded-lg border px-3">
            <Search className="h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tickets or organizations..."
              className="w-full bg-transparent py-2.5 text-sm outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="rounded-lg border bg-white px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            {statuses.map(status => (
              <option key={status} value={status}>
                {formatLabel(status)}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-500">
            No support tickets found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-500">
                <tr>
                  {["Ticket", "Organization", "Category", "Priority", "Status", "Created"].map(h => (
                    <th key={h} className="px-3 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(ticket => (
                  <tr
                    key={ticket._id}
                    onClick={() => setSelectedId(ticket._id)}
                    className="cursor-pointer border-b hover:bg-gray-50"
                  >
                    <td className="px-3 py-4">
                      <p className="font-semibold text-[#00A878]">
                        {ticket.ticketNumber}
                      </p>
                      <p className="mt-1 max-w-56 truncate text-gray-600">
                        {ticket.subject}
                      </p>
                    </td>
                    <td className="px-3 py-4">{organizationName(ticket)}</td>
                    <td className="px-3 py-4">{formatLabel(ticket.category)}</td>
                    <td className="px-3 py-4">{formatLabel(ticket.priority)}</td>
                    <td className="px-3 py-4">
                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs">
                        {formatLabel(ticket.status)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      {dateLabel(ticket.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b p-5">
              <h2 className="text-lg font-semibold">Ticket Details</h2>
              <button
                onClick={() => {
                  setSelectedId(null);
                  setSelected(null);
                  setMessages([]);
                  setReply("");
                  setInternalNote(false);
                }}
                className="rounded-lg border px-3 py-1.5 text-sm"
              >
                Close Panel
              </button>
            </div>

            {detailLoading || !selected || selected._id !== selectedId ? (
              <div className="flex flex-1 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <>
                <div className="space-y-3 border-b p-5">
                  <p className="text-xs font-semibold text-[#00A878]">
                    {selected.ticketNumber}
                  </p>
                  <h3 className="text-lg font-semibold">{selected.subject}</h3>
                  <p className="text-sm text-gray-500">
                    {organizationName(selected)}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">
                    {selected.description}
                  </p>

                  <div className="flex flex-wrap gap-3 pt-2">
                    <label className="text-xs text-gray-500">
                      Status
                      <select
                        value={selected.status}
                        disabled={saving}
                        onChange={e => void changeTicket({
                          status: e.target.value as TicketStatus,
                        })}
                        className="mt-1 block rounded-lg border px-3 py-2 text-sm text-black"
                      >
                        {statuses.map(status => (
                          <option key={status} value={status}>
                            {formatLabel(status)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="text-xs text-gray-500">
                      Priority
                      <select
                        value={selected.priority}
                        disabled={saving}
                        onChange={e => void changeTicket({
                          priority: e.target.value as TicketPriority,
                        })}
                        className="mt-1 block rounded-lg border px-3 py-2 text-sm text-black"
                      >
                        {priorities.map(priority => (
                          <option key={priority} value={priority}>
                            {formatLabel(priority)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto p-5">
                  <h4 className="flex items-center gap-2 text-sm font-semibold">
                    <MessageSquare className="h-4 w-4" />
                    Conversation
                  </h4>

                  {messages.length === 0 && (
                    <p className="text-sm text-gray-400">No replies yet.</p>
                  )}

                  {messages.map(message => (
                    <div
                      key={message._id}
                      className={`rounded-xl p-4 ${
                        message.isInternalNote
                          ? "border border-amber-200 bg-amber-50"
                          : "bg-gray-50"
                      }`}
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                        <span className="font-semibold">
                          {senderName(message.sender)}
                          {message.isInternalNote && " · Internal Note"}
                        </span>
                        <span>{dateLabel(message.createdAt)}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm">
                        {message.message}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t p-5">
                  <textarea
                    value={reply}
                    onChange={e => setReply(e.target.value)}
                    placeholder="Write your reply..."
                    rows={3}
                    maxLength={10000}
                    disabled={selected.status === "closed"}
                    className="w-full resize-none rounded-lg border p-3 text-sm outline-none focus:border-[#00BF83]"
                  />

                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={internalNote}
                        onChange={e => setInternalNote(e.target.checked)}
                      />
                      Internal note
                    </label>

                    <button
                      onClick={() => void sendReply()}
                      disabled={
                        saving ||
                        !reply.trim() ||
                        selected.status === "closed"
                      }
                      className="flex items-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      {saving ? "Sending..." : "Send Reply"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
