"use client";

import { useEffect, useRef, useState } from "react";
import {
  History, X, Search, RefreshCw, Loader2,
  ChevronLeft, ChevronRight, ArrowLeft,
  PhoneCall, MessageSquareText,
} from "lucide-react";

import {
  listTelephoneHistory,
  listAllTelephoneHistory,
  type TelephoneHistoryRow,
  getTelephoneHistoryDetails,
  type TelephoneHistoryList,
  type TelephoneHistoryDetails,
  type VoiceCallFilter,
} from "@/lib/voice-call-api";

const button =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed";

const badgeClass =
  "inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize";

function label(value?: string) {
  return (value || "unknown").replaceAll("-", " ");
}

function duration(value: number) {
  const seconds = Math.max(0, Number(value) || 0);
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function date(value?: string) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
}

function cost(
  value?: string | null,
  currency?: string,
  billingStatus?: string
) {
  if (value === null || value === undefined || value === "") {
    if (billingStatus === "failed") return "Unavailable";
    if (billingStatus === "pending" || billingStatus === "syncing") {
      return "Pending";
    }
    return "Not available";
  }

  const amount = Number(value);
  const code = currency?.toUpperCase();

  if (Number.isFinite(amount) && amount >= 0) {
    const formatINR = (amount: number) =>
      new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(amount);

    if (code === "USD") {
      // Conversion factor observed in the Plivo console.
      const inrPerUsd = 80;
      return `≈ ${formatINR(amount * inrPerUsd)} (USD ${value})`;
    }

    if (code === "INR") {
      return formatINR(amount);
    }
  }

  return `${currency || ""} ${value}`.trim();
}

function statusStyle(status: string) {
  if (status === "completed") return "bg-emerald-50 text-emerald-700";

  if (["failed", "cancelled", "busy", "no-answer"].includes(status)) {
    return "bg-red-50 text-red-700";
  }

  return "bg-blue-50 text-blue-700";
}

export default function VoiceTelephoneHistory({
  organizationId = "",
  voiceAgentId = "",
  agentName = "All organizations",
  globalAdmin = false,
  embedded = false,
  onClose = () => {},
}: {
  organizationId?: string;
  voiceAgentId?: string;
  agentName?: string;
  globalAdmin?: boolean;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<TelephoneHistoryList | null>(null);
  const [detail, setDetail] = useState<TelephoneHistoryDetails | null>(null);
  const [selected, setSelected] = useState<TelephoneHistoryRow | null>(null);
  const [status, setStatus] = useState<VoiceCallFilter>("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    if (embedded) return;
    const node = dialog.current;
    if (node && !node.open) node.showModal();

    return () => {
      if (node?.open) node.close();
    };
  }, [embedded]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [organizationId, voiceAgentId, page, status, query, refresh, globalAdmin];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setLoading(true);
    setError("");
  }
  useEffect(() => {
    const controller = new AbortController();

    (globalAdmin
      ? listAllTelephoneHistory(page, status, query, controller.signal)
      : listTelephoneHistory(
          organizationId, voiceAgentId, page, status, query,
          controller.signal
        )
    )
      .then(result => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Unable to load calls.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [organizationId, voiceAgentId, page, status, query, refresh, globalAdmin]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [organizationId, voiceAgentId, selected, refresh, globalAdmin];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    if (Boolean(selected)) {
    setDetail(null);
    setDetailLoading(true);
    setDetailError("");
    }
  }
  useEffect(() => {
    if (!selected) return;

    const controller = new AbortController();

    getTelephoneHistoryDetails(
      globalAdmin ? selected.organization || "" : organizationId,
      globalAdmin ? selected.voiceAgent || "" : voiceAgentId,
      selected._id,
      controller.signal
    )
      .then(result => {
        if (!controller.signal.aborted) setDetail(result);
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setDetailError(err instanceof Error ? err.message : "Unable to load details.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });

    return () => controller.abort();
  }, [organizationId, voiceAgentId, selected, refresh, globalAdmin]);

  const pages = Math.max(1, Math.ceil(
    (data?.total || 0) / (data?.pageSize || 20)
  ));

  const conversation = detail?.conversation;

  const content = (
      <div className={embedded ? "flex flex-col" : "flex max-h-[90dvh] flex-col"}>
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id="telephone-history-title" className="flex items-center gap-2 text-lg font-bold">
              <History size={21} className="text-emerald-600" />
              Telephone Call History
            </h2>
            <p className="mt-1 truncate text-sm text-slate-500">{agentName}</p>
          </div>

          {!embedded && (
            <button
              type="button"
              aria-label="Close history"
              className="rounded-lg p-2 hover:bg-slate-100"
              onClick={onClose}
            >
              <X size={22} />
            </button>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">

          {!selected && (
            <>
              <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[
                  ["Live calls", data?.statistics?.totalCalls],
                  ["Completed", data?.statistics?.completedCalls],
                  ["Active", data?.statistics?.activeCalls],
                  ["Unsuccessful", data?.statistics?.unsuccessfulCalls],
                  ["Call duration", data?.statistics
                    ? duration(data.statistics.totalDurationSeconds)
                    : null],
                ].map(([name, value]) => (
                  <div key={String(name)} className="rounded-xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-medium text-slate-500">{name}</p>
                    <p className="mt-2 text-2xl font-bold tabular-nums">{value ?? "—"}</p>
                  </div>
                ))}
              </div>

              <div className="mb-4 flex flex-wrap items-center gap-3">
                <form
                  onSubmit={event => {
                    event.preventDefault();
                    setPage(1);
                    setQuery(search.trim());
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2"
                >
                  <div className="relative min-w-0 flex-1">
                    <Search size={17} className="absolute left-3 top-3 text-slate-400" />
                    <input
                      type="search"
                      aria-label="Search customer or phone number"
                      value={search}
                      onChange={event => setSearch(event.target.value)}
                      placeholder="Search customer, number, agent or organization"
                      className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button className={button} type="submit">Search</button>
                </form>

                <select
                  aria-label="Filter call status"
                  value={status}
                  onChange={event => {
                    setStatus(event.target.value as VoiceCallFilter);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  {[
                    "all", "completed", "in-progress", "ringing",
                    "initiated", "queued", "no-answer", "busy",
                    "failed", "cancelled",
                  ].map(value => (
                    <option key={value} value={value}>
                      {value === "all" ? "All statuses" : label(value)}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className={button}
                  onClick={() => setRefresh(value => value + 1)}
                  disabled={loading}
                >
                  <RefreshCw size={15} /> Refresh
                </button>
              </div>

              {error && (
                <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              {loading ? (
                <div role="status" className="flex items-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2 size={18} className="animate-spin" /> Loading calls…
                </div>
              ) : !data?.calls.length ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
                  <PhoneCall size={30} className="mx-auto mb-3 text-slate-400" />
                  <p className="font-medium">No telephone calls found</p>
                  <p className="mt-1 text-sm text-slate-500">Try another search or status.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full whitespace-nowrap text-left text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500">
                      <tr>
                        {["Customer", ...(globalAdmin ? ["Voice agent", "Organization"] : []), "Created (IST)", "Status", "Duration", "Outcome", "Plivo charge", ""].map((heading, index) => (
                          <th scope="col" key={index} className="px-4 py-3 font-semibold">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.calls.map(call => (
                        <tr key={call._id} className="hover:bg-slate-50">
                          <td className="px-4 py-3.5">
                            <p className="font-medium">{call.conversationInfo?.contactName || call.toNumber}</p>
                            {call.conversationInfo?.contactName && (
                              <p className="mt-1 text-xs text-slate-500">{call.toNumber}</p>
                            )}
                          </td>
                          {globalAdmin && (
                            <>
                              <td className="px-4 py-3.5">{call.voiceAgentName || "Unknown agent"}</td>
                              <td className="px-4 py-3.5">{call.organizationName || "Unknown organization"}</td>
                            </>
                          )}
 <td className="px-4 py-3.5 text-slate-600">{date(call.createdAt)}</td>
                          <td className="px-4 py-3.5">
                            <span className={`${badgeClass} ${statusStyle(call.status)}`}>
                              {label(call.status)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">{duration(call.durationSeconds)}</td>
                          <td className="px-4 py-3.5">
                            <p className="capitalize">{label(call.conversationInfo?.outcome)}</p>
                            {call.conversationInfo?.followUpRequired && (
                              <p className="mt-1 text-xs text-amber-700">Follow-up required</p>
                            )}
                          </td>
                          <td className="px-4 py-3.5">{cost(call.billingCost, call.currency, call.billingStatus)}</td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              className={button}
                              disabled={globalAdmin && (
                                call.organizationStatus !== "active" ||
                                !call.organization ||
                                !call.voiceAgent
                              )}
                              onClick={() => {
                                setDetail(null);
                                setSelected(call);
                              }}
                            >
                              <MessageSquareText size={15} /> View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
                <p>{data?.total ?? 0} calls · Page {page} of {pages}</p>
                <div className="flex gap-2">
                  <button type="button" className={button} disabled={loading || page <= 1} onClick={() => setPage(value => value - 1)}>
                    <ChevronLeft size={16} /> Previous
                  </button>
                  <button type="button" className={button} disabled={loading || page >= pages} onClick={() => setPage(value => value + 1)}>
                    Next <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )}

          {selected && (
            <>
              <div className="mb-5 flex items-center justify-between">
                <button type="button" className={button} onClick={() => setSelected(null)}>
                  <ArrowLeft size={16} /> Back to history
                </button>
                <button type="button" className={button} disabled={detailLoading} onClick={() => setRefresh(value => value + 1)}>
                  <RefreshCw size={16} /> Refresh
                </button>
              </div>

              {detailLoading && <p role="status" className="text-sm text-slate-500">Loading conversation…</p>}
              {detailError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{detailError}</p>}

              {detail && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold">{conversation?.contactName || detail.call.toNumber}</h3>
 <p className="mt-1 text-sm text-slate-500">{detail.call.toNumber} · {date(detail.call.createdAt)}</p>
                    </div>
                    <span className={`${badgeClass} ${statusStyle(detail.call.status)}`}>
                      {label(detail.call.status)}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      ["Duration", duration(detail.call.durationSeconds)],
                      ["Transcript messages", String(conversation?.messages?.length || 0)],
                      ["Plivo call charge", cost(detail.call.billingCost, detail.call.currency, detail.call.billingStatus)],
                      ["Billed duration", detail.call.billingCost != null
                        ? duration(detail.call.billableSeconds)
                        : "Not available"],
                      ["Call type", detail.call.campaign ? "Campaign" : "Telephone test"],
                    ].map(([name, value]) => (
                      <div key={name} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <p className="text-xs text-slate-500">{name}</p>
                        <p className="mt-2 font-semibold">{value}</p>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-slate-500">
                    Charges are imported from Plivo call detail records.
                    INR equivalents use the observed Plivo conversion factor of ₹80 per USD. Gemini AI charges are not included.
                  </p>

                  {detail.call.campaign && (
                    <p className="text-xs text-slate-500">Campaign ID: {detail.call.campaign}</p>
                  )}

                  <section className="rounded-xl border border-slate-200 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold">AI conversation analysis</h3>
                      <span className={`${badgeClass} bg-slate-100 text-slate-700`}>
                        {label(conversation?.analysisStatus)}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 text-sm">
                      <span className="rounded-lg bg-slate-50 px-3 py-2 capitalize">Outcome: {label(conversation?.outcome)}</span>
                      <span className="rounded-lg bg-slate-50 px-3 py-2 capitalize">Sentiment: {label(conversation?.sentiment)}</span>
                    </div>

                    <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {conversation?.summary || "No AI summary has been saved for this call."}
                    </p>

                    {!!conversation?.keyPoints?.length && (
                      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-700">
                        {conversation.keyPoints.map((point, index) => <li key={index}>{point}</li>)}
                      </ul>
                    )}

                    {conversation?.followUpRequired && (
                      <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                        <p className="font-semibold">Human follow-up required</p>
                        <p className="mt-1">{conversation.followUpReason || "Review the conversation."}</p>
                      </div>
                    )}

                    <p className="mt-4 text-xs text-slate-500">
                      AI analysis is advisory. It does not confirm actual business transactions.
                    </p>
                  </section>

                  <section className="rounded-xl border border-slate-200 p-5">
                    <h3 className="mb-4 font-bold">Conversation transcript</h3>

                    {!conversation?.messages?.length ? (
                      <p className="text-sm text-slate-500">No transcript was recorded.</p>
                    ) : (
                      <div className="space-y-3">
                        {conversation.messages.map((message, index) => (
                          <div
                            key={index}
                            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                          >
                            <div className={`max-w-[90%] rounded-2xl px-4 py-3 ${
                              message.role === "user"
                                ? "bg-emerald-50 text-emerald-950"
                                : "bg-slate-100 text-slate-900"
                            }`}>
                              <div className="mb-1 flex flex-wrap items-center gap-3">
                                <span className="text-xs font-semibold">
                                  {message.role === "user" ? "Customer" : "AI agent"}
                                </span>
                                <span className="text-xs opacity-60">{date(message.timestamp)}</span>
                              </div>
                              <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.text}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}
            </>
          )}
        </div>
      </div>
  );

  if (embedded) {
    return (
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {content}
      </section>
    );
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="telephone-history-title"
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto w-[95vw] max-w-6xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60"
    >
      {content}
    </dialog>
  );
}
