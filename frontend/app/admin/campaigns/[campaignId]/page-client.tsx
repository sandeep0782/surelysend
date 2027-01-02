"use client";

import PreviewImage from "next/image";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  campaignApi,
  type CampaignReportResponse,
} from "@/lib/campaign-api";
import { organizationCampaignApi } from "@/lib/organization-campaign-api";

function CampaignReportContent({ organizationMode }: { organizationMode: boolean }) {
  const params = useParams();
  const campaignId = String(params.campaignId ?? params.id);

  const [report, setReport] =
    useState<CampaignReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrPreview, setQrPreview] = useState<{
    name: string;
    messageText?: string;
    headerImageUrl?: string;
  } | null>(null);
  const [error, setError] = useState("");

  const fetchReport = useCallback((active: () => boolean = () => true) => {
    return (organizationMode
      ? organizationCampaignApi.getReport(campaignId)
      : campaignApi.getReport(campaignId))
      .then(async (result: CampaignReportResponse) => {
        if (!active()) return;
        setReport(result);
        const campaignResult = organizationMode
          ? await organizationCampaignApi.getCampaign(campaignId)
          : await campaignApi.getCampaign(campaignId);
        if (!active()) return;
        const campaign = campaignResult.campaign;
        setQrPreview(campaign.senderType === "qr-session"
          ? { name: campaign.name, messageText: campaign.messageText, headerImageUrl: campaign.headerImageUrl }
          : null);
      }).catch((err: unknown) => {
        if (active()) setError(err instanceof Error ? err.message : "Unable to load campaign report");
      }).finally(() => { if (active()) setLoading(false); });
  }, [campaignId, organizationMode]);

  function loadReport() {
    setLoading(true);
    setError("");
    return fetchReport();
  }
  const [reportScope, setReportScope] = useState("");
  const scope = String(organizationMode) + ":" + campaignId;
  if (reportScope !== scope) {
    setReportScope(scope);
    setReport(null);
    setQrPreview(null);
    setLoading(true);
    setError("");
  }
  useEffect(() => {
    let active = true;
    void fetchReport(() => active);
    return () => { active = false; };
  }, [fetchReport]);

  return (
    <div className="space-y-5 ss-admin-page">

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
          {organizationMode && (
            <Link
              href={`/dashboard/campaigns/${encodeURIComponent(campaignId)}/contacts`}
              className="rounded-md border border-emerald-200 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
            >
              Select Contacts
            </Link>
          )}
          <Link
            href={organizationMode
              ? `/dashboard/campaigns/${encodeURIComponent(campaignId)}/recipients`
              : `/admin/campaigns/recipients?campaignId=${encodeURIComponent(campaignId)}`}
            className="rounded-md border px-4 py-2 text-sm hover:bg-muted"
          >
            Manage Recipients
          </Link>
          <Link
            href={organizationMode ? "/dashboard/campaigns" : "/admin/campaigns"}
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

      {!loading && qrPreview && (
        <section className="max-w-xl space-y-4 rounded-lg border p-5">
          <h2 className="text-lg font-semibold">
            QR Campaign Preview
          </h2>

          <p className="font-medium">{qrPreview.name}</p>

          {qrPreview.headerImageUrl && (
            <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }}
              src={qrPreview.headerImageUrl}
              alt="Campaign image preview"
              className="max-h-80 w-full rounded-md object-contain"
            />
          )}

          {qrPreview.messageText && (
            <p className="whitespace-pre-wrap text-sm">
              {qrPreview.messageText}
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            Preview only. No messages are sent from this page.
          </p>
        </section>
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
                    "Progress",
                    "Pending",
                    "Queued",
                    "Send Unknown",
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
                    <td className="p-3">
                      <div className="min-w-24">
                        <span className="text-xs font-medium">
                          {run.progressPercent ?? 0}%
                        </span>
                        <div className="mt-1 h-2 rounded-full bg-muted">
                          <div
                            className="h-2 rounded-full bg-primary"
                            style={{
                              width: `${Math.min(100, Math.max(0, run.progressPercent ?? 0))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="p-3">{run.pending}</td>
                    <td className="p-3">{run.queued ?? 0}</td>
                    <td className="p-3">
                      {(run.sendUnknown ?? 0) > 0 ? (
                        <span className="font-semibold text-amber-700">
                          {run.sendUnknown} — Review
                        </span>
                      ) : 0}
                    </td>
                    <td className="p-3">{run.sent}</td>
                    <td className="p-3">{run.delivered}</td>
                    <td className="p-3">{run.read}</td>
                    <td className="p-3">{run.failed}</td>

                    <td className="whitespace-nowrap p-3">
                      <Link
                        href={organizationMode
                          ? `/dashboard/campaigns/${campaignId}/reports/runs/${run.runId}`
                          : `/admin/campaigns/${campaignId}/runs/${run.runId}`}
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
                      colSpan={15}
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

export default function CampaignReportPage({
  organizationMode = false,
}: {
  organizationMode?: boolean;
} = {}) {
  return (
    <Suspense fallback={
      <div className="p-6">Loading campaign report...</div>
    }>
      <CampaignReportContent organizationMode={organizationMode} />
    </Suspense>
  );
}
