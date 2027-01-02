"use client";

import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import {
  History, RefreshCw, Eye, Clock,
  MessageSquare, ChevronLeft, ChevronRight,
  Loader2, X, Sparkles, AlertCircle, CheckCircle2,
} from "lucide-react";

import {
  getVoiceConversations,
  getAllAdminVoiceConversations,
  getVoiceConversation,
  retryVoiceConversationAnalysis,
  type VoiceConversation,
  type VoiceConversationList,
} from "@/lib/voice-agent-api";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50";

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function agentName(item: VoiceConversation) {
  return typeof item.voiceAgent === "object"
    ? item.voiceAgent?.name || "Unknown agent"
    : item.voiceAgent || "Unknown agent";
}

function statusClass(status: string) {
  if (status === "completed")
    return "bg-emerald-50 text-emerald-700";
  if (status === "failed")
    return "bg-red-50 text-red-700";
  if (status === "in-progress")
    return "bg-blue-50 text-blue-700";
  return "bg-gray-100 text-gray-600";
}

export default function VoiceConversationHistory({
  organizationId,
  globalAdmin = false,
}: {
  organizationId?: string;
  globalAdmin?: boolean;
}) {
  const [data, setData] =
    useState<VoiceConversationList | null>(null);

  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [providerFilter, setProviderFilter] = useState("all");
  const [selectedId, setSelectedId] = useState("");
  const [selectedOrganization, setSelectedOrganization] = useState("");
  const [selectedOrganizationName, setSelectedOrganizationName] = useState("");

  const selectedOrganizationId = globalAdmin
    ? selectedOrganization
    : organizationId || "";
  const [selected, setSelected] =
    useState<VoiceConversation | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [retryingAnalysis, setRetryingAnalysis] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [detailRefresh, setDetailRefresh] = useState(0);
  const retryBusy = useRef(false);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [selectedOrganizationId, selectedId];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setRetryError("");
  }

  async function retryAnalysis() {
    if (!selectedId || retryBusy.current ||
        !/^[a-f0-9]{24}$/i.test(selectedOrganizationId)) return;

    retryBusy.current = true;
    setRetryingAnalysis(true);
    setRetryError("");

    try {
      await retryVoiceConversationAnalysis(
        selectedOrganizationId,
        selectedId
      );

      setDetailRefresh(n => n + 1);
      setRefresh(n => n + 1);

    } catch (err) {
      setRetryError(
        err instanceof Error
          ? err.message
          : "Unable to retry analysis."
      );
    } finally {
      retryBusy.current = false;
      setRetryingAnalysis(false);
    }
  }

  useEffect(() => {
    if (!selectedId) return;

    const dialog = dialogRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";

    return () => {
      if (dialog?.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [selectedId]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [organizationId, globalAdmin, page, refresh];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    setLoading(true);
    setError("");
    setData(null);
  }
  useEffect(() => {
    let ignore = false;

    (globalAdmin
      ? getAllAdminVoiceConversations(page)
      : getVoiceConversations(organizationId || "", page))
      .then(result => {
        if (!ignore) setData(result);
      })
      .catch(err => {
        if (!ignore) {
          setError(err instanceof Error
            ? err.message
            : "Unable to load conversations.");
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => { ignore = true; };
  }, [organizationId, globalAdmin, page, refresh]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs4 = [selectedOrganizationId, selectedId, detailRefresh];
  const [previousResetInputs4, setPreviousResetInputs4] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs4 === null || resetInputs4.some((value, index) => !Object.is(value, previousResetInputs4[index]))) {
    setPreviousResetInputs4(resetInputs4);
    setSelected(null); setDetailError(""); setDetailLoading(Boolean(selectedId && /^[a-f0-9]{24}$/i.test(selectedOrganizationId)));
  }
  useEffect(() => {
    let ignore = false;

    if (!selectedId ||
        !/^[a-f0-9]{24}$/i.test(selectedOrganizationId)) {

      return;
    }

    getVoiceConversation(selectedOrganizationId, selectedId)
      .then(result => {
        if (!ignore) setSelected(result);
      })
      .catch(err => {
        if (!ignore) {
          setDetailError(err instanceof Error
            ? err.message
            : "Unable to load transcript.");
        }
      })
      .finally(() => {
        if (!ignore) setDetailLoading(false);
      });

    return () => { ignore = true; };
  }, [selectedOrganizationId, selectedId, detailRefresh]);

  const selectedConversationId = selected?._id;
  const selectedConversationStatus = selected?.status;
  const selectedAnalysisStatus = selected?.analysisStatus;
  useEffect(() => {
    if (
      !selectedId ||
      !/^[a-f0-9]{24}$/i.test(selectedOrganizationId) ||
      selectedConversationId !== selectedId ||
      selectedConversationStatus !== "completed" ||
      !["pending", "processing"].includes(
        selectedAnalysisStatus || "pending"
      )
    ) return;

    let cancelled = false;
    let analysisPollingAttempts = 0;
    let timer: ReturnType<typeof setTimeout>;

    async function refreshAnalysis() {
      if (cancelled || analysisPollingAttempts >= 20) return;

      analysisPollingAttempts++;

      try {
        const result = await getVoiceConversation(
          selectedOrganizationId,
          selectedId
        );

        if (cancelled) return;

        setSelected(result);

        if (["completed", "failed", "skipped"].includes(
          result.analysisStatus || ""
        )) {
          setRefresh(n => n + 1);
          return;
        }
      } catch {
        if (cancelled) return;
      }

      if (!cancelled && analysisPollingAttempts < 20) {
        timer = setTimeout(refreshAnalysis, 3000);
      }
    }

    timer = setTimeout(refreshAnalysis, 3000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    selectedOrganizationId,
    selectedId,
    selectedConversationId,
    selectedConversationStatus,
    selectedAnalysisStatus,
  ]);

  const conversations = data?.conversations ?? [];

  const filtered = conversations.filter(item =>
    (statusFilter === "all" ||
      item.status === statusFilter) &&
    (providerFilter === "all" ||
      item.provider === providerFilter)
  );

  const pages = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : 1;

  return (
    <section className="space-y-5 text-gray-900">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-[#00A878]">
            <History size={18} /> Voice AI
          </div>
          <h2 className="mt-2 text-2xl font-bold">
            Agent Test History
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {globalAdmin
              ? "Review browser test conversations across all organizations."
              : "Review browser test conversations and transcripts."}
          </p>
        </div>

        <button
          type="button"
          className={buttonClass}
          disabled={loading}
          onClick={() => setRefresh(n => n + 1)}
        >
          <RefreshCw size={16}
            className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Total conversations", data?.total ?? 0],
          ["Completed on page",
            conversations.filter(c => c.status === "completed").length],
          ["Failed on page",
            conversations.filter(c => c.status === "failed").length],
          ["Duration on page",
            formatDuration(conversations.reduce(
              (sum, c) => sum + c.durationSeconds, 0
            ))],
        ].map(([label, value]) => (
          <div key={label}
            className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-gray-500">
              {label}
            </p>
            <p className="mt-2 text-2xl font-bold">
              {loading || !data ? "—" : value}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <select
            aria-label="Conversation status"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="in-progress">In progress</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            aria-label="AI provider"
            value={providerFilter}
            onChange={e => setProviderFilter(e.target.value)}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            <option value="all">All providers</option>
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
          </select>

          <span className="text-xs text-gray-500">
            Filters apply to the current page.
          </span>
        </div>

        {error && (
          <p role="alert" className="p-4 text-sm text-red-600">
            {error}
          </p>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500">
            <Loader2 size={18} className="animate-spin" />
            Loading conversations...
          </div>
        ) : !error && filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            <MessageSquare size={30} className="mx-auto mb-3" />
            No matching conversations.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  {["Agent", ...(globalAdmin ? ["Organization"] : []),
                    "Date & time", "Provider", "Language",
                    "Duration", "Status", "Outcome", "Action"
                  ].map(label => (
                    <th key={label} className="px-4 py-3 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y">
                {filtered.map(item => (
                  <tr key={item._id} className="hover:bg-gray-50">
                    <td className="px-4 py-4 font-medium">
                      {agentName(item)}
                    </td>
                    {globalAdmin && (
                      <td className="px-4 py-4">
                        <p className="font-medium">
                          {item.organizationName || "Unknown organization"}
                        </p>
                        {item.organizationStatus !== "active" && (
                          <p className="text-xs text-gray-500">
                            Inactive or unavailable
                          </p>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-4">
                      {new Date(item.startedAt).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}
                    </td>
                    <td className="px-4 py-4 capitalize">
                      {item.provider}
                    </td>
                    <td className="px-4 py-4 uppercase">
                      {item.language}
                    </td>
                    <td className="px-4 py-4">
                      {formatDuration(item.durationSeconds)}
                    </td>
                    <td className="px-4 py-4">
                      <span className={
                        "rounded-full px-2.5 py-1 text-xs font-medium capitalize " +
                        statusClass(item.status)
                      }>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 capitalize">
                      {item.outcome}
                    </td>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        className={buttonClass}
                        disabled={retryingAnalysis || (globalAdmin && (
                          item.organizationStatus !== "active" ||
                          !/^[a-f0-9]{24}$/i.test(item.organization)
                        ))}
                        onClick={() => {
                          setSelected(null);
                          setSelectedOrganization(item.organization);
                          setSelectedOrganizationName(item.organizationName || "");
                          setSelectedId(item._id);
                        }}
                      >
                        <Eye size={15} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t p-4">
          <p className="text-sm text-gray-500">
            Page {page} of {pages}
          </p>
          <div className="flex gap-2">
            <button type="button" className={buttonClass}
              disabled={loading || page <= 1}
              onClick={() => setPage(n => n - 1)}>
              <ChevronLeft size={16} /> Previous
            </button>
            <button type="button" className={buttonClass}
              disabled={loading || page >= pages}
              onClick={() => setPage(n => n + 1)}>
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {selectedId && createPortal(
        <dialog
          ref={dialogRef}
          aria-labelledby="voice-transcript-title"
          onCancel={event => {
            event.preventDefault();
            setSelectedId("");
          }}
          onClick={event => {
            if (event.target === event.currentTarget) {
              const rect = event.currentTarget.getBoundingClientRect();
              if (
                event.clientX < rect.left ||
                event.clientX > rect.right ||
                event.clientY < rect.top ||
                event.clientY > rect.bottom
              ) setSelectedId("");
            }
          }}
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/50"
        >
        <section className="p-5 sm:p-6">
          <header className="flex items-center justify-between gap-3">
            <h3 id="voice-transcript-title" className="text-lg font-semibold">
              Conversation details
            </h3>
            <button type="button" className={buttonClass}
              onClick={() => setSelectedId("")}>
              <X size={16} /> Close
            </button>
          </header>

          {detailLoading && (
            <p className="mt-4 text-sm text-gray-500">
              Loading transcript...
            </p>
          )}

          {detailError && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {detailError}
            </p>
          )}

          {selected && (
            <>
              <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600">
                <span>{agentName(selected)}</span>
                {globalAdmin && (
                  <span>Organization: {selectedOrganizationName}</span>
                )}
                <span className="flex items-center gap-1">
                  <Clock size={15} />
                  {formatDuration(selected.durationSeconds)}
                </span>
                <span>
                  {selected.messages?.length ?? 0} messages
                </span>
              </div>

              {selected.errorMessage && (
                <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">
                  {selected.errorMessage}
                </p>
              )}

              <div className="mt-5 rounded-xl border border-gray-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-gray-50 px-4 py-3">
                  <h4 className="flex items-center gap-2 font-semibold">
                    <Sparkles size={18} className="text-[#00A878]" />
                    AI Conversation Analysis
                  </h4>

                  <span className={
                    "rounded-full px-2.5 py-1 text-xs font-medium capitalize " +
                    statusClass(selected.analysisStatus || "pending")
                  }>
                    {selected.analysisStatus || "pending"}
                  </span>
                </div>

                <div className="space-y-4 p-4">
                  {selected.analysisStatus === "completed" ? (
                    <>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border p-3">
                          <p className="text-xs text-gray-500">
                            Detected outcome
                          </p>
                          <p className="mt-1 font-semibold capitalize">
                            {selected.outcome.replace(/-/g, " ")}
                          </p>
                        </div>

                        <div className="rounded-lg border p-3">
                          <p className="text-xs text-gray-500">
                            Sentiment
                          </p>
                          <p className={
                            "mt-1 font-semibold capitalize " +
                            (selected.sentiment === "positive"
                              ? "text-emerald-700"
                              : selected.sentiment === "negative"
                                ? "text-red-600"
                                : "text-gray-700")
                          }>
                            {selected.sentiment || "unknown"}
                          </p>
                        </div>

                        <div className="rounded-lg border p-3">
                          <p className="text-xs text-gray-500">
                            AI recommends follow-up
                          </p>
                          <p className="mt-1 font-semibold">
                            {selected.followUpRequired === undefined
                              ? "Unknown"
                              : selected.followUpRequired ? "Yes" : "No"}
                          </p>
                        </div>
                      </div>

                      <div>
                        <h5 className="text-sm font-semibold">
                          Conversation summary
                        </h5>
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-600">
                          {selected.summary || "No summary available."}
                        </p>
                      </div>

                      {!!selected.keyPoints?.length && (
                        <div>
                          <h5 className="text-sm font-semibold">
                            Key conversation points
                          </h5>
                          <div className="mt-2 space-y-2">
                            {selected.keyPoints.map((point, index) => (
                              <div key={index}
                                className="flex items-start gap-2 text-sm text-gray-600">
                                <CheckCircle2 size={15}
                                  className="mt-0.5 shrink-0 text-emerald-600" />
                                <span className="break-words">{point}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {selected.followUpReason && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                          <h5 className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                            <AlertCircle size={16} />
                            Follow-up recommendation
                          </h5>
                          <p className="mt-2 text-sm text-amber-800">
                            {selected.followUpReason}
                          </p>
                        </div>
                      )}

                      <p className="text-xs leading-relaxed text-gray-500">
                        AI-generated analysis. Customer agreement does not
                        verify an actual order confirmation or transaction.
                        Review important commitments before taking action.
                      </p>

                      <div className="flex flex-wrap gap-3 border-t pt-3 text-xs text-gray-500">
                        <span className="capitalize">
                          Provider: {selected.analysisProvider || "Unknown"}
                        </span>
                        <span>
                          Model: {selected.analysisModel || "Unknown"}
                        </span>
                        {selected.analyzedAt && (
                          <span>
                            Analyzed: {new Date(selected.analyzedAt)
                              .toLocaleString("en-IN", {
                                timeZone: "Asia/Kolkata",
                              })}
                          </span>
                        )}
                      </div>
                    </>
                  ) : selected.analysisStatus === "failed" ? (
                    <p className="flex items-center gap-2 text-sm text-red-600">
                      <AlertCircle size={16} />
                      {selected.analysisError || "Analysis failed."}
                    </p>
                  ) : selected.analysisStatus === "skipped" ? (
                    <p className="text-sm text-gray-500">
                      {selected.summary || "Analysis skipped."}
                    </p>
                  ) : (
                    <p className="flex items-center gap-2 text-sm text-gray-500">
                      {selected.analysisStatus === "processing" && (
                        <Loader2 size={16} className="animate-spin" />
                      )}
                      {selected.analysisStatus === "processing"
                        ? "Gemini is analyzing this conversation."
                        : "Conversation analysis is not yet available."}
                    </p>
                  )}
                </div>
              </div>

              {selected.provider === "gemini" &&
                selected.status === "completed" &&
                ["pending", "failed"].includes(
                  selected.analysisStatus || "pending"
                ) && (
                  <div className="mt-3 rounded-xl border bg-gray-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">
                          Analysis attempts
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {selected.analysisAttempts || 0} of 3 used
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={
                          retryingAnalysis ||
                          (selected.analysisAttempts || 0) >= 3
                        }
                        onClick={retryAnalysis}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-medium text-white hover:bg-[#008F66] disabled:opacity-50"
                      >
                        <RefreshCw size={16}
                          className={retryingAnalysis ? "animate-spin" : ""} />
                        {retryingAnalysis
                          ? "Requesting..."
                          : selected.analysisStatus === "failed"
                            ? "Retry Analysis"
                            : "Generate Analysis"}
                      </button>
                    </div>

                    {(selected.analysisAttempts || 0) >= 3 && (
                      <p className="mt-2 text-xs text-red-600">
                        Maximum analysis attempts reached.
                      </p>
                    )}

                    {retryError && (
                      <p role="alert" className="mt-2 text-sm text-red-600">
                        {retryError}
                      </p>
                    )}
                  </div>
                )}

              <h4 className="mt-5 flex items-center gap-2 text-sm font-semibold">
                <MessageSquare size={17} />
                Conversation Transcript
              </h4>

              <div className="mt-3 max-h-[500px] space-y-3 overflow-y-auto rounded-xl bg-gray-50 p-4">
                {(selected.messages ?? []).map((message, index) => (
                  <div key={index}
                    className={`flex ${
                      message.role === "user"
                        ? "justify-end" : "justify-start"
                    }`}>
                    <div className={`max-w-[85%] rounded-xl border p-3 text-sm ${
                      message.role === "user"
                        ? "border-emerald-100 bg-emerald-50"
                        : "bg-white"
                    }`}>
                      <p className="mb-1 text-xs font-semibold text-gray-500">
                        {message.role === "user" ? "User" : "AI Assistant"}
                      </p>
                      <p className="whitespace-pre-wrap break-words">
                        {message.text}
                      </p>
                      {message.timestamp && (
                        <p className="mt-2 text-xs text-gray-400">
                          {new Date(message.timestamp).toLocaleTimeString(
                            "en-IN", { timeZone: "Asia/Kolkata" }
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
                {!selected.messages?.length && (
                  <p className="text-sm text-gray-500">
                    No transcript messages available.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
        </dialog>,
        document.body
      )}
    </section>
  );
}
