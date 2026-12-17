"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  campaignApi,
  type CampaignReportResponse,
} from "@/lib/campaign-api";

function CampaignReportContent() {
  const params = useParams();
  const campaignId = String(params.campaignId);

  const [report, setReport] =
    useState<CampaignReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadReport() {
    setLoading(true);
    setError("");

    try {
      const result = await campaignApi.getReport(campaignId);
      setReport(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load campaign report"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReport();
  }, [campaignId]);

  return (
    <div className="space-y-6 p-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            Campaign Report
          </h1>
          <p className="text-sm text-muted-foreground">
            Campaign ID: {campaignId}
          </p>
        </div>

        <div className="flex gap-2">
          <Link
            href={`/admin/campaigns/recipients?campaignId=${encodeURIComponent(campaignId)}`}
            className="rounded-md border px-4 py-2 text-sm hover:bg-muted"
          >
            Manage Recipients
          </Link>
          <Link
            href="/admin/campaigns"
            className="rounded-md border px-4 py-2 text-sm hover:bg-muted"
          >
            Back to Campaigns
          </Link>

          <button
            onClick={() => void loadReport()}
            disabled={loading}
            className="rounded-md border px-4 py-2 text-sm disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {loading && (
        <p className="text-sm text-muted-foreground">
          Loading campaign report...
        </p>
      )}

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && report && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">
                Total Campaign Runs
              </p>
              <p className="mt-2 text-3xl font-bold">
                {report.totalRuns}
              </p>
            </div>

            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">
                Campaign ID
              </p>
              <p className="mt-2 break-all text-sm font-medium">
                {report.campaignId}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <div className="border-b p-4">
              <h2 className="text-lg font-semibold">
                Campaign Run History
              </h2>
              <p className="text-sm text-muted-foreground">
                All previous and current campaign runs
              </p>
            </div>

            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {[
                    "Run",
                    "Date",
                    "Mode",
                    "Status",
                    "Total",
                    "Simulated",
                    "Sent",
                    "Delivered",
                    "Read",
                    "Failed",
                    "Details",
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="whitespace-nowrap p-3"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {report.runs.map((run, index) => (
                  <tr key={run.runId} className="border-t">
                    <td className="whitespace-nowrap p-3 font-medium">
                      Run #{report.totalRuns - index}
                    </td>

                    <td className="whitespace-nowrap p-3">
                      {new Date(run.createdAt).toLocaleString()}
                    </td>

                    <td className="p-3">
                      <span className="rounded-full border px-2 py-1 text-xs">
                        {run.mode === "live" ? "LIVE" : "DRY RUN"}
                      </span>
                    </td>

                    <td className="p-3">{run.status}</td>
                    <td className="p-3">{run.totalRecipients}</td>
                    <td className="p-3">{run.simulated}</td>
                    <td className="p-3">{run.sent}</td>
                    <td className="p-3">{run.delivered}</td>
                    <td className="p-3">{run.read}</td>
                    <td className="p-3">{run.failed}</td>

                    <td className="whitespace-nowrap p-3">
                      <Link
                        href={`/admin/campaigns/${campaignId}/runs/${run.runId}`}
                        className="font-medium text-primary underline"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}

                {report.runs.length === 0 && (
                  <tr>
                    <td
                      colSpan={11}
                      className="p-8 text-center text-muted-foreground"
                    >
                      No campaign runs yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default function CampaignReportPage() {
  return (
    <Suspense fallback={
      <div className="p-6">Loading campaign report...</div>
    }>
      <CampaignReportContent />
    </Suspense>
  );
}
