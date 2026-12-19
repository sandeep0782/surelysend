"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, RefreshCw } from "lucide-react";

type Campaign = {
  id: string;
  name: string;
  status: string;
  senderType: string;
};

type CampaignRun = {
  runId: string;
  status: string;
  createdAt: string;
  totalRecipients: number;
  pending: number;
  queued: number;
  sending: number;
  sendUnknown: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number;
  deliveryRate: number;
  readRate: number;
};

type ReportResponse = {
  success: boolean;
  message?: string;
  campaign: Campaign;
  totalRuns: number;
  runs: CampaignRun[];
};

export default function CampaignDrilldownPage() {
  const params = useParams();
  const campaignId = String(params.campaignId ?? "");

  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadReport() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/proxy/organization-dashboard/campaign-reports/${encodeURIComponent(campaignId)}`,
          {
            credentials: "include",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data: ReportResponse = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load campaign report");
        }

        if (!controller.signal.aborted) setReport(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setReport(null);
          setError(
            err instanceof Error ? err.message : "Unable to load campaign report"
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    if (campaignId) void loadReport();

    return () => controller.abort();
  }, [campaignId, refresh]);

  const number = (value: number) => value.toLocaleString();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/dashboard/reports"
            className="mb-3 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-[#00A878]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Reports
          </Link>

          <h1 className="text-2xl font-semibold text-gray-900">
            {report?.campaign.name ?? "Campaign Drill-Down"}
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Individual live campaign runs and delivery performance
          </p>
        </div>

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

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {report && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-4">
            <p className="text-sm text-gray-500">Campaign Status</p>
            <p className="mt-1 text-xl font-semibold capitalize">
              {report.campaign.status}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4">
            <p className="text-sm text-gray-500">Sender Type</p>
            <p className="mt-1 text-xl font-semibold">
              {report.campaign.senderType === "qr-session" ? "QR" : "Cloud API"}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4">
            <p className="text-sm text-gray-500">Live Runs</p>
            <p className="mt-1 text-xl font-semibold">
              {number(report.totalRuns)}
            </p>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Campaign Run Performance</h2>
          <p className="mt-1 text-xs text-gray-500">
            Each row represents a live campaign execution. Repeated runs are shown separately.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                {[
                  "Run Date", "Status", "Recipients", "Sent",
                  "Delivered", "Read", "Failed", "Skipped",
                  "Delivery Rate", "Read Rate",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {report?.runs.map((run) => (
                <tr key={run.runId} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/dashboard/reports/${campaignId}/runs/${run.runId}`}
                      className="font-medium text-[#00A878] hover:underline"
                      title="View recipient delivery details"
                    >
                      {new Date(run.createdAt).toLocaleString()}
                    </Link>
                  </td>
                  <td className="px-4 py-3 capitalize">{run.status}</td>
                  <td className="px-4 py-3">{number(run.totalRecipients)}</td>
                  <td className="px-4 py-3">{number(run.sent)}</td>
                  <td className="px-4 py-3">{number(run.delivered)}</td>
                  <td className="px-4 py-3">{number(run.read)}</td>
                  <td className="px-4 py-3">{number(run.failed)}</td>
                  <td className="px-4 py-3">{number(run.skipped)}</td>
                  <td className="px-4 py-3">{run.deliveryRate}%</td>
                  <td className="px-4 py-3">{run.readRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>

          {loading && (
            <p className="p-6 text-center text-sm text-gray-500">
              Loading campaign runs...
            </p>
          )}

          {!loading && !error && report?.runs.length === 0 && (
            <p className="p-8 text-center text-sm text-gray-500">
              No live campaign runs found.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
