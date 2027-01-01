"use client";

import {
  formatCampaignSkipReason,
} from "@/lib/campaign-skip-reasons";


import { Suspense } from "react";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { campaignApi, type CampaignRunReport } from "@/lib/campaign-api";
import { organizationCampaignApi } from "@/lib/organization-campaign-api";

import {
  campaignRunReportApi,
  type RunRecipient,
  type DeliveryStatus,
} from "@/lib/campaign-run-report-api";

const statuses = [
  "pending", "queued", "sending", "send_unknown", "sent",
  "delivered", "read", "failed", "skipped", "simulated",
];

function RunDeliveryReportContent({ organizationMode }: { organizationMode: boolean }) {
  const params = useParams();
  const campaignId = String(params.campaignId ?? params.id);
  const runId = String(params.runId);

  const [recipients, setRecipients] = useState<RunRecipient[]>([]);
  const [summary, setSummary] = useState<CampaignRunReport | null>(null);
  const [status, setStatus] = useState("");
  const [phone, setPhone] = useState("");
  const [debouncedPhone, setDebouncedPhone] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPhone(phone);
    }, 400);

    return () => clearTimeout(timer);
  }, [phone]);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const result = await campaignRunReportApi.list(
          campaignId, runId, page, status, debouncedPhone, organizationMode
        );

        if (!active) return;

        setRecipients(result.recipients);
        setTotal(result.pagination.total);
        setTotalPages(result.pagination.totalPages);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load report"
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [campaignId, runId, page, status, debouncedPhone, refreshKey]);

  const [exporting, setExporting] = useState(false);

  async function downloadCsv() {
    if (exporting) return;
    setExporting(true);
    setError("");

    try {
      const all: RunRecipient[] = [];
      let currentPage = 1;
      let pages = 1;

      do {
        const result = await campaignRunReportApi.list(
          campaignId, runId, currentPage, status, phone, organizationMode
        );
        all.push(...result.recipients);
        pages = result.pagination.totalPages;
        currentPage++;
      } while (currentPage <= pages);

      const headers = [
        "Name", "Phone", "Status", "Sent At",
        "Delivered At", "Read At", "Failure Reason"
      ];

      const escapeCsv = (value: unknown) => {
        const text = String(value ?? "");
        const safe = /^[=+@\\t\\r-]/.test(text) ? "'" + text : text;
        return '"' + safe.replace(/"/g, '""') + '"';
      };

      const rows = all.map((r) => [
        r.name, r.phoneNumber, r.status,
        r.sentAt || "", r.deliveredAt || "",
        r.readAt || "", r.failureReason || ""
      ].map(escapeCsv).join(","));

      const csv = [headers.join(","), ...rows].join("\r\n");
      const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `delivery-report-${runId}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    let active = true;

    (organizationMode ? organizationCampaignApi.getReport(campaignId) : campaignApi.getReport(campaignId))
      .then((result) => {
        if (active) {
          setSummary(
            result.runs.find((run) => run.runId === runId) ?? null
          );
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load summary"
          );
        }
      });

    return () => {
      active = false;
    };
  }, [campaignId, runId, refreshKey]);

  function formatDate(value?: string | null) {
    return value ? new Date(value).toLocaleString() : "—";
  }

  return (
    <div className="w-full space-y-5 ss-admin-page">
      <div>
        <Link href={organizationMode ? `/dashboard/campaigns/${encodeURIComponent(campaignId)}/reports` : `/admin/campaigns/${encodeURIComponent(campaignId)}`} className="text-sm underline">
          Back to Campaign Reports
        </Link>
        <h1 className="mt-3 text-2xl font-bold">
          Recipient Delivery Report
        </h1>
        <p className="break-all text-sm text-muted-foreground">
          Run ID: {runId}
        </p>
        {summary && (
          <p className="mt-2 text-sm font-semibold">
            Run Mode: {summary.mode === "live" ? "LIVE" : "DRY RUN"}
          </p>
        )}
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          {[
            ["Total", summary.totalRecipients],
            ["Simulated", summary.simulated],
            ["Pending", summary.pending],
            ["Queued", summary.queued ?? 0],
            ["Send Unknown", summary.sendUnknown ?? 0],
            ["Progress", `${summary.progressPercent ?? 0}%`],
            ["Sent", summary.sent],
            ["Delivered", summary.delivered],
            ["Read", summary.read],
            ["Failed", summary.failed],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-2 text-2xl font-bold">{value}</p>
            </div>
          ))}
        </div>
      )}

      {(summary?.sendUnknown ?? 0) > 0 && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Manual review required:</strong>{" "}
          {summary?.sendUnknown} message(s) have an uncertain sending outcome.
          Check WhatsApp and delivery logs before taking any action.
          Do not automatically resend these messages.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <input
          type="search"
          placeholder="Search phone number"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value.replace(/\D/g, "").slice(0, 15));
            setPage(1);
          }}
          className="rounded-md border bg-background p-2"
        />
        <label htmlFor="status">Delivery Status</label>
        <select
          id="status"
          className="rounded-md border bg-background p-2"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setPhone("");
            setDebouncedPhone("");
            setStatus("");
            setPage(1);
          }}
          disabled={!phone && !status}
          className="rounded-md border px-4 py-2 disabled:opacity-50"
        >
          Clear Filters
        </button>
        <span className="text-sm">Recipients: {total}</span>
        <button
          type="button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loading}
          className="rounded-md border px-4 py-2 disabled:opacity-50"
        >
          {loading ? "Loading..." : "Refresh Report"}
        </button>

        <button
          type="button"
          onClick={() => void downloadCsv()}
          disabled={loading || exporting}
          className="rounded-md border px-4 py-2 disabled:opacity-50"
        >
          {exporting ? "Exporting..." : "Download CSV Report"}
        </button>

      </div>

      {error && <p className="text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50">
            <tr>
              {[
                "Name", "Phone", "Status", "Sent At",
                "Delivered At", "Read At", "Failure Reason"
              ].map((heading) => (
                <th key={heading} className="whitespace-nowrap p-3">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {!loading && recipients.map((recipient) => (
              <tr key={recipient._id} className="border-t">
                <td className="p-3">{recipient.name || "—"}</td>
                <td className="p-3">{recipient.phoneNumber}</td>
                <td className="p-3">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                      recipient.status === "delivered" ||
                      recipient.status === "read"
                        ? "bg-green-100 text-green-800"
                        : recipient.status === "sent"
                          ? "bg-blue-100 text-blue-800"
                          : recipient.status === "failed"
                            ? "bg-red-100 text-red-800"
                            : recipient.status === "skipped"
                              ? "bg-gray-100 text-gray-800"
                              : "bg-yellow-100 text-yellow-800"
                    }`}
                  >
                    {recipient.status}
                  </span>
                </td>
                <td className="p-3">{formatDate(recipient.sentAt)}</td>
                <td className="p-3">{formatDate(recipient.deliveredAt)}</td>
                <td className="p-3">{formatDate(recipient.readAt)}</td>
                <td className="p-3">
                  {formatCampaignSkipReason(recipient.failureReason)}
                </td>
              </tr>
            ))}

            <tr>
              <td colSpan={7} className="p-4 text-center">
                {loading
                  ? "Loading..."
                  : error
                    ? "Unable to load recipients."
                    : recipients.length === 0
                      ? "No recipients found."
                      : ""}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-4">
        <button
          className="rounded-md border px-4 py-2 disabled:opacity-50"
          disabled={loading || page <= 1}
          onClick={() => setPage((value) => value - 1)}
        >
          Previous
        </button>

        <span>Page {page} of {Math.max(totalPages, 1)}</span>

        <button
          className="rounded-md border px-4 py-2 disabled:opacity-50"
          disabled={loading || page >= totalPages}
          onClick={() => setPage((value) => value + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export default function RunDeliveryReportPage({ organizationMode = false }: { organizationMode?: boolean } = {}) {
  return (
    <Suspense fallback={
      <div className="w-full p-6">Loading delivery report...</div>
    }>
      <RunDeliveryReportContent organizationMode={organizationMode} />
    </Suspense>
  );
}
