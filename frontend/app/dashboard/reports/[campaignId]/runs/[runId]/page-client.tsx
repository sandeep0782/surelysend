"use client";

import {
  formatCampaignSkipReason,
} from "@/lib/campaign-skip-reasons";


import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, RefreshCw, Download } from "lucide-react";

type Recipient = {
  id: string;
  name: string;
  phoneNumber: string;
  status: string;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  failureReason: string;
};

type Report = {
  success: boolean;
  message?: string;
  campaign: { id: string; name: string };
  run: { id: string; status: string; createdAt: string };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  recipients: Recipient[];
};

const statuses = [
  "all", "pending", "queued", "sending", "send_unknown",
  "sent", "delivered", "read", "failed", "skipped",
];

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : "—";
}

export default function RunRecipientReportPage() {
  const params = useParams();
  const campaignId = String(params.campaignId ?? "");
  const runId = String(params.runId ?? "");

  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");

      try {
        const query = new URLSearchParams({
          status,
          page: String(page),
          limit: "25",
        });

        const response = await fetch(
          `/api/proxy/organization-dashboard/campaign-reports/${encodeURIComponent(campaignId)}/runs/${encodeURIComponent(runId)}/recipients?${query}`,
          {
            credentials: "include",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data: Report = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load recipients");
        }

        if (!controller.signal.aborted) setReport(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setReport(null);
          setError(
            err instanceof Error ? err.message : "Unable to load recipients"
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    if (campaignId && runId) void load();

    return () => controller.abort();
  }, [campaignId, runId, status, page, refresh]);

  async function exportCSV() {
    setExporting(true);
    setError("");

    try {
      const query = new URLSearchParams({ status });

      const response = await fetch(
        `/api/proxy/organization-dashboard/campaign-reports/${encodeURIComponent(campaignId)}/runs/${encodeURIComponent(runId)}/recipients/export?${query}`,
        {
          credentials: "include",
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to export recipient CSV");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `campaign-recipients-${runId}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to export recipient CSV"
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={`/dashboard/reports/${campaignId}`}
            className="mb-3 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-[#00A878]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Campaign Runs
          </Link>

          <h1 className="text-2xl font-semibold">
            Recipient Delivery Report
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            {report?.campaign.name ?? "Campaign"} — Individual message statuses
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCSV}
            disabled={exporting || loading}
            className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exporting ? "Exporting..." : "Export CSV"}
          </button>

        <button
          type="button"
          onClick={() => setRefresh((value) => value + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4">
        <label htmlFor="recipient-status" className="text-sm font-medium">
          Message Status
        </label>

        <select
          id="recipient-status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="rounded-lg border px-3 py-2 text-sm"
        >
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item === "all" ? "All Statuses" : item.replaceAll("_", " ")}
            </option>
          ))}
        </select>

        <span className="text-sm text-gray-500">
          {report ? `${report.pagination.total.toLocaleString()} recipients` : ""}
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                {[
                  "Name", "Phone Number", "Status", "Sent At",
                  "Delivered At", "Read At", "Failure Reason",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y">
              {report?.recipients.map((recipient) => (
                <tr key={recipient.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">{recipient.name || "—"}</td>
                  <td className="px-4 py-3">{recipient.phoneNumber}</td>
                  <td className="px-4 py-3 capitalize">
                    {recipient.status.replaceAll("_", " ")}
                  </td>
                  <td className="px-4 py-3">{formatDate(recipient.sentAt)}</td>
                  <td className="px-4 py-3">{formatDate(recipient.deliveredAt)}</td>
                  <td className="px-4 py-3">{formatDate(recipient.readAt)}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-red-600" title={recipient.failureReason || ""}>
                    {formatCampaignSkipReason(recipient.failureReason)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {loading && (
            <p className="p-6 text-center text-sm text-gray-500">
              Loading recipients...
            </p>
          )}

          {!loading && !error && report?.recipients.length === 0 && (
            <p className="p-8 text-center text-sm text-gray-500">
              No recipients found for this status.
            </p>
          )}
        </div>

        {report && report.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-4 py-3">
            <span className="text-sm text-gray-500">
              Page {report.pagination.page} of {report.pagination.totalPages}
            </span>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={loading || page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40"
              >
                Previous
              </button>

              <button
                type="button"
                disabled={loading || page >= report.pagination.totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
