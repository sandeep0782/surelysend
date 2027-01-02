"use client";

import { useEffect, useState } from "react";

import {
  PhoneCall,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  Clock,
} from "lucide-react";

import {
  listVoiceCalls,
  listAllAdminVoiceCalls,
  getVoiceCall,
  synchronizeVoiceCall,
  isTerminalVoiceCall,
  type VoiceCall,
  type VoiceCallList,
  type VoiceCallDetails,
  type VoiceCallFilter,
} from "@/lib/voice-call-api";

const statuses: VoiceCallFilter[] = [
  "all",
  "queued",
  "initiated",
  "ringing",
  "in-progress",
  "completed",
  "busy",
  "no-answer",
  "failed",
  "cancelled",
];

const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

function formatDate(value?: string | null) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatDuration(seconds = 0) {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;

  return (
    (hours ? String(hours).padStart(2, "0") + ":" : "") +
    String(minutes).padStart(2, "0") +
    ":" +
    String(remainder).padStart(2, "0")
  );
}

function statusLabel(status: string) {
  return status
    .replaceAll("-", " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function Status({ status }: { status: string }) {
  const color =
    status === "completed"
      ? "bg-emerald-50 text-emerald-700"
      : ["failed", "busy", "no-answer"].includes(status)
        ? "bg-red-50 text-red-700"
        : status === "cancelled"
          ? "bg-gray-100 text-gray-600"
          : "bg-blue-50 text-blue-700";

  return (
    <span
      className={
        "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium " +
        color
      }
    >
      {statusLabel(status)}
    </span>
  );
}

function agentName(call: VoiceCall) {
  return typeof call.voiceAgent === "object"
    ? call.voiceAgent?.name || "Unknown agent"
    : "Voice agent";
}

export default function VoiceCallHistory({
  organizationId,
  globalAdmin = false,
}: {
  organizationId?: string;
  globalAdmin?: boolean;
}) {
  const [data, setData] = useState<VoiceCallList | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<VoiceCallFilter>("all");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedCall, setSelectedCall] =
    useState<VoiceCall | null>(null);

  const [details, setDetails] =
    useState<VoiceCallDetails | null>(null);

  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailRefresh, setDetailRefresh] = useState(0);
  const [syncing, setSyncing] = useState(false);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [organizationId, globalAdmin, page, status, refresh];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setLoading(true);
    setError("");
  }
  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;

    (globalAdmin
      ? listAllAdminVoiceCalls(page, controller.signal, status)
      : listVoiceCalls(organizationId || "", page, controller.signal, status))
      .then(result => {
        if (!disposed) setData(result);
      })
      .catch(err => {
        if (!disposed) {
          setData(null);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load call history."
          );
        }
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [organizationId, globalAdmin, page, status, refresh]);

  const selectedId = selectedCall?._id;
  const selectedOrganizationId = globalAdmin
    ? selectedCall?.organization
    : organizationId;

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [selectedOrganizationId, selectedId, detailRefresh];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    if (Boolean(selectedId && selectedOrganizationId)) {
    setDetailLoading(true);
    setDetailError("");
    }
  }
  useEffect(() => {
    if (!selectedId || !selectedOrganizationId) return;

    const controller = new AbortController();
    let disposed = false;

    getVoiceCall(
      selectedOrganizationId,
      selectedId,
      controller.signal
    )
      .then(result => {
        if (!disposed) setDetails(result);
      })
      .catch(err => {
        if (!disposed) {
          setDetailError(
            err instanceof Error
              ? err.message
              : "Unable to load call details."
          );
        }
      })
      .finally(() => {
        if (!disposed) setDetailLoading(false);
      });

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [selectedOrganizationId, selectedId, detailRefresh]);

  async function syncCall() {
    if (!selectedId || !selectedOrganizationId || syncing ||
        !details || details.call.campaign ||
        details.call.run || details.call.runRecipient ||
        (globalAdmin && selectedCall?.organizationStatus !== "active")) return;

    setSyncing(true);
    setDetailError("");

    try {
      await synchronizeVoiceCall(
        selectedOrganizationId,
        selectedId
      );

      setDetailRefresh(value => value + 1);
      setRefresh(value => value + 1);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Unable to synchronize call."
      );
    } finally {
      setSyncing(false);
    }
  }

  const stats = data?.statistics;
  const pages = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : 1;

  const cards = [
    ["Total calls", stats?.totalCalls],
    ["Completed", stats?.completedCalls],
    ["Active", stats?.activeCalls],
    ["Failed", stats?.failedCalls],
    ["Cancelled", stats?.cancelledCalls],
    ["Busy", stats?.busyCalls],
    ["No answer", stats?.noAnswerCalls],
    ["Simulated duration",
      stats ? formatDuration(stats.totalDurationSeconds) : null],
    ["Billable seconds", stats?.totalBillableSeconds],
    ["Actual calls", stats?.actualCalls],
  ];

  return (
    <section className="space-y-5 text-gray-900">

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-[#00A878]">
            <PhoneCall size={18} /> Voice AI
          </div>

          <h2 className="mt-2 text-2xl font-bold">
            Telephone Call History
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            {globalAdmin
              ? "Monitor simulated calls across all organizations."
              : "Monitor simulated calls and telephone events."}
          </p>
        </div>

        <button
          type="button"
          className={secondary}
          disabled={loading}
          onClick={() => setRefresh(value => value + 1)}
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </header>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        Simulation only. No actual telephone calls or charges.
        All timestamps are displayed in IST.
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {cards.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-medium text-gray-500">
              {label}
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {value ?? "—"}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div>
            <h3 className="font-semibold">Call records</h3>
            <p className="text-xs text-gray-500">
              {data ? `${data.total} matching records` : "Loading records"}
            </p>
          </div>

          <select
            aria-label="Filter by call status"
            value={status}
            onChange={event => {
              setStatus(event.target.value as VoiceCallFilter);
              setPage(1);
            }}
            className="rounded-lg border bg-white px-3 py-2 text-sm"
          >
            {statuses.map(item => (
              <option key={item} value={item}>
                {item === "all"
                  ? "All statuses"
                  : statusLabel(item)}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div role="alert" className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500">
            <Loader2 size={18} className="animate-spin" />
            Loading calls...
          </div>
        ) : data?.calls.length ? (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  {[
                    "Voice agent",
                    ...(globalAdmin ? ["Organization"] : []),
                    "Provider",
                    "Status",
                    "Simulated duration",
                    "Billable seconds",
                    "Created (IST)",
                    "Action",
                  ].map(label => (
                    <th key={label} className="px-4 py-3 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y">
                {data.calls.map(call => (
                  <tr key={call._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">
                      {agentName(call)}
                    </td>

                    {globalAdmin && (
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {call.organizationName || "Unknown organization"}
                        </p>
                        {call.organizationStatus !== "active" && (
                          <p className="text-xs text-gray-500">
                            Inactive or unavailable
                          </p>
                        )}
                      </td>
                    )}

                    <td className="px-4 py-3 capitalize">
                      {call.telephonyProvider}
                    </td>

                    <td className="px-4 py-3">
                      <Status status={call.status} />
                    </td>

                    <td className="px-4 py-3 tabular-nums">
                      {formatDuration(call.durationSeconds)}
                    </td>

                    <td className="px-4 py-3">
                      {call.billableSeconds}
                    </td>

                    <td className="px-4 py-3 text-gray-500">
                      {formatDate(call.createdAt)}
                    </td>

                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className={secondary}
                        disabled={globalAdmin && (
                          call.organizationStatus !== "active" ||
                          !/^[a-f0-9]{24}$/i.test(call.organization)
                        )}
                        onClick={() => {
                          setDetails(null);
                          setDetailError("");
                          setSelectedCall(call);
                        }}
                      >
                        <Eye size={15} /> Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !error && (
          <div className="p-12 text-center text-sm text-gray-500">
            <PhoneCall size={30} className="mx-auto mb-3 text-gray-400" />
            No matching call records.
          </div>
        )}

        {data && (
          <div className="flex items-center justify-between gap-3 border-t p-4">
            <p className="text-sm text-gray-500">
              Page {page} of {pages}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                className={secondary}
                disabled={page <= 1 || loading}
                onClick={() => setPage(value => value - 1)}
              >
                <ChevronLeft size={16} /> Previous
              </button>

              <button
                type="button"
                className={secondary}
                disabled={page >= pages || loading}
                onClick={() => setPage(value => value + 1)}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedCall && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Call details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">
                  Call Details
                </h3>
                <p className="text-sm text-gray-500">
                  {agentName(selectedCall)}
                </p>
                {globalAdmin && (
                  <p className="mt-1 text-sm text-gray-500">
                    Organization: {selectedCall.organizationName}
                  </p>
                )}
              </div>

              <button
                type="button"
                aria-label="Close details"
                disabled={syncing}
                onClick={() => {
                  setSelectedCall(null);
                  setDetails(null);
                }}
                className="rounded-lg p-2 hover:bg-gray-100 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            {detailError && (
              <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {detailError}
                <button
                  type="button"
                  className="ml-2 underline"
                  onClick={() => setDetailRefresh(value => value + 1)}
                >
                  Retry
                </button>
              </div>
            )}

            {detailLoading ? (
              <div className="flex justify-center p-10">
                <Loader2 className="animate-spin" />
              </div>
            ) : details && (
              <>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    ["Status", <Status key="status" status={details.call.status} />],
                    ["Provider", details.call.telephonyProvider],
                    ["Simulated duration", formatDuration(details.call.durationSeconds)],
                    ["Billable seconds", details.call.billableSeconds],
                    ["Initiated", formatDate(details.call.initiatedAt)],
                    ["Ringing", formatDate(details.call.ringingAt)],
                    ["Answered", formatDate(details.call.answeredAt)],
                    ["Ended", formatDate(details.call.endedAt)],
                  ].map(([label, value], index) => (
                    <div key={index} className="rounded-lg border p-3">
                      <p className="text-xs text-gray-500">{label}</p>
                      <div className="mt-1 text-sm font-medium">
                        {value}
                      </div>
                    </div>
                  ))}
                </div>

                {!isTerminalVoiceCall(details.call.status) &&
                  !details.call.campaign &&
                  !details.call.run &&
                  !details.call.runRecipient &&
                  (!globalAdmin || selectedCall.organizationStatus === "active") && (
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={syncCall}
                    className={secondary + " mt-4"}
                  >
                    <RefreshCw
                      size={16}
                      className={syncing ? "animate-spin" : ""}
                    />
                    Synchronize status
                  </button>
                )}

                <div className="mt-6">
                  <h4 className="flex items-center gap-2 font-semibold">
                    <Clock size={18} /> Call Event Timeline
                  </h4>

                  {details.events.length === 0 ? (
                    <p className="mt-4 text-sm text-gray-500">
                      No recorded events yet.
                    </p>
                  ) : (
                    <div className="ml-2 mt-5 space-y-5 border-l border-gray-200 pl-5">
                      {details.events.map(event => (
                        <div key={event._id} className="relative">
                          <div className="absolute -left-[25px] top-2 h-2.5 w-2.5 rounded-full bg-[#00A878]" />

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Status status={event.status} />
                            <span className="text-xs text-gray-500">
                              {formatDate(event.occurredAt)}
                            </span>
                          </div>

                          <p className="mt-1 text-xs text-gray-500">
                            {statusLabel(event.processingStatus)}
                            {" · "}
                            {event.source}
                            {event.durationSeconds !== null &&
                              ` · ${formatDuration(event.durationSeconds)}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <p className="mt-6 text-xs text-gray-500">
                  This is a simulated call record. No actual customer conversation occurred.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
