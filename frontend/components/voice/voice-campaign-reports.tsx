"use client";

import { useEffect, useState } from "react";

import {
  ArrowLeft,
  BarChart3,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  listVoiceCampaignRuns,
  getVoiceCampaignRun,
  listVoiceRunRecipients,
  type VoiceCampaign,
  type VoiceCampaignRun,
  type VoiceRunRecipient,
  type VoiceRunRecipientStatus,
} from "@/lib/voice-campaign-api";

type Props = {
  campaign: VoiceCampaign;
  organizationId?: string;
  onClose: () => void;
};

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

function formatDate(value?: string | null) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function Status({ value }: { value: string }) {
  const color =
    ["completed", "simulated"].includes(value)
      ? "bg-emerald-50 text-emerald-700"
      : value === "failed"
        ? "bg-red-50 text-red-700"
        : ["running", "processing", "queued"].includes(value)
          ? "bg-blue-50 text-blue-700"
          : value === "skipped"
            ? "bg-amber-50 text-amber-700"
            : "bg-gray-100 text-gray-700";

  return (
    <span className={"rounded-full px-2.5 py-1 text-xs font-semibold capitalize " + color}>
      {value.replaceAll("-", " ")}
    </span>
  );
}

function Pagination({
  page,
  total,
  pageSize,
  loading,
  onChange,
}: {
  page: number;
  total: number;
  pageSize: number;
  loading: boolean;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex items-center justify-between border-t px-5 py-4">
      <span className="text-sm text-gray-500">
        Page {page} of {pages} · {total} records
      </span>

      <div className="flex gap-2">
        <button
          className={buttonClass}
          disabled={loading || page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft size={16} />
        </button>

        <button
          className={buttonClass}
          disabled={loading || page >= pages}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default function VoiceCampaignReports({
  campaign,
  organizationId,
  onClose,
}: Props) {
  const [runs, setRuns] = useState<VoiceCampaignRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState("");
  const [run, setRun] = useState<VoiceCampaignRun | null>(null);
  const [recipients, setRecipients] = useState<VoiceRunRecipient[]>([]);

  const [runPage, setRunPage] = useState(1);
  const [runTotal, setRunTotal] = useState(0);
  const [runPageSize, setRunPageSize] = useState(25);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const [status, setStatus] =
    useState<VoiceRunRecipientStatus | "all">("all");

  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [campaign._id, organizationId, runPage, refresh];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setLoading(true);
    setError("");
  }
  useEffect(() => {
    const controller = new AbortController();

    listVoiceCampaignRuns(
      campaign._id,
      runPage,
      organizationId,
      controller.signal,
    )
      .then(result => {
        if (controller.signal.aborted) return;

        setRuns(result.runs);
        setRunTotal(result.total);
        setRunPageSize(result.pageSize);

        setSelectedRunId(current =>
          result.runs.some(item => item._id === current)
            ? current
            : result.runs[0]?._id || ""
        );
      })
      .catch(err => {
        if (controller.signal.aborted) return;

        setError(err instanceof Error
          ? err.message
          : "Unable to load campaign runs.");

        setRuns([]);
        setRunTotal(0);
        setSelectedRunId("");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [campaign._id, organizationId, runPage, refresh]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [
    campaign._id,
    organizationId,
    selectedRunId,
    page,
    status,
    refresh,
  ];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    if (!selectedRunId) { setRun(null); setRecipients([]); setTotal(0); setDetailLoading(false); setDetailError(""); } else { setDetailLoading(true); setDetailError(""); }
  }
  useEffect(() => {
    if (!selectedRunId) {

      return;
    }

    const controller = new AbortController();

    Promise.all([
      getVoiceCampaignRun(
        campaign._id,
        selectedRunId,
        organizationId,
        controller.signal,
      ),

      listVoiceRunRecipients(
        campaign._id,
        selectedRunId,
        page,
        status,
        organizationId,
        controller.signal,
      ),
    ])
      .then(([details, report]) => {
        if (controller.signal.aborted) return;

        setRun(details.run);
        setRecipients(report.recipients);
        setTotal(report.total);
        setPageSize(report.pageSize);
      })
      .catch(err => {
        if (controller.signal.aborted) return;

        setDetailError(err instanceof Error
          ? err.message
          : "Unable to load execution report.");

        setRun(null);
        setRecipients([]);
        setTotal(0);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    campaign._id,
    organizationId,
    selectedRunId,
    page,
    status,
    refresh,
  ]);

  const hasActiveRuns =
    runs.some(item =>
      ["queued", "running", "paused"].includes(item.status)
    ) ||
    (run !== null &&
      ["queued", "running", "paused"].includes(run.status));

  useEffect(() => {
    if (!hasActiveRuns) return;

    const timer = window.setInterval(() => {
      setRefresh(value => value + 1);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [hasActiveRuns]);

  function selectRun(id: string) {
    setRun(null);
    setRecipients([]);
    setTotal(0);
    setPage(1);
    setStatus("all");
    setSelectedRunId(id);
  }

  const displayedRun =
    run?._id === selectedRunId ? run : null;

  const successRate =
    displayedRun && displayedRun.totalRecipients > 0
      ? Math.round(
          (displayedRun.mode === "telephone_live"
            ? displayedRun.completedCount ?? 0
            : displayedRun.simulatedCount) /
          displayedRun.totalRecipients * 100
        )
      : 0;

  const metrics = displayedRun ? [
    {
      label: "Total recipients",
      value: displayedRun.totalRecipients,
      color: "text-gray-900",
    },
    {
      label: "Eligible",
      value: displayedRun.eligibleCount,
      color: "text-blue-600",
    },
    {
      label: displayedRun.mode === "telephone_live"
        ? "Completed calls" : "Simulated",
      value: displayedRun.mode === "telephone_live"
        ? displayedRun.completedCount ?? 0
        : displayedRun.simulatedCount,
      color: "text-emerald-600",
    },
    {
      label: "Skipped",
      value: displayedRun.skippedCount,
      color: "text-amber-600",
    },
    {
      label: "Failed",
      value: displayedRun.failedCount,
      color: "text-red-600",
    },
    {
      label: "Cancelled",
      value: displayedRun.cancelledCount ?? 0,
      color: "text-red-600",
    },
    {
      label: "Actual calls",
      value: displayedRun.mode === "telephone_live"
        ? displayedRun.actualCallCount ?? 0
        : 0,
      color: "text-gray-900",
    },
    {
      label: "Telephone charges",
      value: displayedRun.mode === "telephone_live"
        ? "See Call History"
        : "₹0",
      color: "text-emerald-600",
    },
  ] : [];

  return (
    <div className="space-y-5">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className={buttonClass}
          >
            <ArrowLeft size={16} />
            Back
          </button>

          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900">
              <BarChart3 size={22} className="text-[#00A878]" />
              Campaign Reports
            </h2>

            <p className="text-sm text-gray-500">
              {campaign.name}
            </p>
          </div>
        </div>

        <button
          onClick={() => setRefresh(value => value + 1)}
          disabled={loading || detailLoading}
          className={buttonClass}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        {campaign.executionMode === "telephone_live"
          ? "Live Plivo campaign reports. AI outcomes are advisory. Actual charges are available in Call History."
          : campaign.executionMode === "telephone_simulation"
          ? "Telephone simulation reports. No actual calls, customer conversations or telephone charges."
          : "Dry-run reports only. No actual telephone calls or customer outcomes."}
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b px-5 py-4">
          <h3 className="font-semibold text-gray-900">
            Execution History
          </h3>
        </div>

        {loading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="animate-spin text-[#00A878]" />
          </div>
        ) : runs.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-500">
            No campaign executions found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  {["Run", "Created (IST)", "Recipients", campaign.executionMode === "telephone_live"
                    ? "Completed" : "Simulated", "Status", "Action"].map(label => (
                    <th key={label} className="px-5 py-3 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {runs.map(item => (
                  <tr
                    key={item._id}
                    className={item._id === selectedRunId
                      ? "bg-emerald-50/50"
                      : "hover:bg-gray-50"}
                  >
                    <td className="px-5 py-4 font-semibold">
                      #{item.runNumber}
                      <p className="mt-1 text-xs font-normal text-gray-500">
                        {item.mode === "telephone_live"
                          ? "Live Telephone Campaign"
                          : item.mode === "telephone_simulation"
                            ? "Telephone Simulation"
                            : "Dry Run"}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      {formatDate(item.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      {item.totalRecipients}
                    </td>
                    <td className="px-5 py-4">
                      {item.mode === "telephone_live"
                        ? item.completedCount ?? 0
                        : item.simulatedCount}
                    </td>
                    <td className="px-5 py-4">
                      <Status value={item.status} />
                    </td>
                    <td className="px-5 py-4">
                      <button
                        className={buttonClass}
                        onClick={() => selectRun(item._id)}
                        disabled={item._id === selectedRunId}
                      >
                        {item._id === selectedRunId
                          ? "Selected"
                          : "View Report"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={runPage}
          total={runTotal}
          pageSize={runPageSize}
          loading={loading}
          onChange={value => {
            setRunPage(value);
            selectRun("");
          }}
        />
      </section>

      {detailError && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {detailError}
        </div>
      )}

      {detailLoading && !displayedRun && (
        <div className="flex justify-center p-8">
          <Loader2 className="animate-spin text-[#00A878]" />
        </div>
      )}

      {displayedRun && (
        <>
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-gray-900">
                  Run #{displayedRun.runNumber} Summary
                  <span className="ml-2 text-xs font-normal text-gray-500">
                    {displayedRun.mode === "telephone_live"
                      ? "Live Telephone Campaign"
                      : displayedRun.mode === "telephone_simulation"
                        ? "Telephone Simulation"
                        : "Dry Run"}
                  </span>
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  Started: {formatDate(displayedRun.startedAt)}
                  {" · "}
                  Completed: {formatDate(displayedRun.completedAt)}
                </p>
              </div>

              <Status value={displayedRun.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              {metrics.map(metric => (
                <div
                  key={metric.label}
                  className="rounded-xl border border-gray-100 bg-gray-50 p-4"
                >
                  <p className="text-xs text-gray-500">
                    {metric.label}
                  </p>
                  <p className={"mt-2 text-2xl font-bold " + metric.color}>
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-gray-600">
                  Simulation success rate
                </span>
                <span className="font-semibold">
                  {successRate}%
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full bg-[#00A878]"
                  style={{ width: successRate + "%" }}
                />
              </div>
            </div>

            {["queued", "running"].includes(displayedRun.status) && (
              <p className="text-xs text-gray-500">
                Summary counters are finalized when execution ends.
              </p>
            )}

            {displayedRun.nextExecutionAt &&
              ["queued", "paused"].includes(displayedRun.status) && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <p className="font-semibold">
                    {displayedRun.status === "paused"
                      ? "Paused execution"
                      : "Execution deferred"}
                  </p>
                  <p className="mt-1 capitalize">
                    Reason: {(displayedRun.deferralReason || "scheduled")
                      .replaceAll("-", " ")}
                  </p>
                  <p className="mt-1">
                    Next eligible execution: {formatDate(displayedRun.nextExecutionAt)} IST
                  </p>
                </div>
            )}

            {displayedRun.lastError && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {displayedRun.lastError}
              </p>
            )}

          </section>

          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
              <h3 className="font-semibold text-gray-900">
                Recipient Execution Results
              </h3>

              <select
                value={status}
                onChange={event => {
                  setStatus(event.target.value as VoiceRunRecipientStatus | "all");
                  setPage(1);
                }}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              >
                {[
                  "all",
                  "pending",
                  "processing",
                  "simulated",
                  "skipped",
                  "failed",
                  "cancelled",
                ].map(value => (
                  <option key={value} value={value}>
                    {value === "all"
                      ? "All statuses"
                      : value.charAt(0).toUpperCase() + value.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            {detailLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="animate-spin text-[#00A878]" />
              </div>
            ) : recipients.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">
                No matching recipient results.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      {[
                        "Contact",
                        "Phone Number",
                        "Status",
                        "Outcome",
                        "Attempts",
                        ...(displayedRun.mode !== "dry_run"
                          ? ["Retries", "Last Call Status", "Next Retry (IST)"]
                          : []),
                        "Duration",
                        "Remarks",
                      ].map(label => (
                        <th key={label} className="px-5 py-3 font-medium">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {recipients.map(item => (
                      <tr key={item._id}>
                        <td className="px-5 py-4 font-medium">
                          {item.name || "Unnamed contact"}
                        </td>
                        <td className="px-5 py-4">
                          {item.phoneNumber}
                        </td>
                        <td className="px-5 py-4">
                          <Status value={item.status} />
                        </td>
                        <td className="px-5 py-4 capitalize">
                          {item.outcome.replaceAll("-", " ")}
                        </td>
                        <td className="px-5 py-4">
                          {item.attempts}
                        </td>
                        {displayedRun.mode !== "dry_run" && (
                          <>
                            <td className="px-5 py-4">
                              {item.retryCount ?? Math.max(0, item.attempts - 1)}
                            </td>
                            <td className="px-5 py-4">
                              {item.lastCallStatus
                                ? <Status value={item.lastCallStatus} />
                                : "—"}
                            </td>
                            <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                              {formatDate(item.nextAttemptAt)}
                            </td>
                          </>
                        )}
                        <td className="px-5 py-4">
                          {item.durationSeconds} sec
                        </td>
                        <td className="px-5 py-4 text-gray-500">
                          {item.skipReason || item.errorMessage || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <Pagination
              page={page}
              total={total}
              pageSize={pageSize}
              loading={detailLoading}
              onChange={setPage}
            />

          </section>
        </>
      )}

    </div>
  );
}
