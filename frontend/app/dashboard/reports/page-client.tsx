"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import Link from "next/link";

type CampaignReport = {
  campaignId: string;
  name: string;
  status: string;
  senderType: string;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  deliveryRate: number;
  readRate: number;
};

type ReportResponse = {
  success: boolean;
  message?: string;
  report: CampaignReport[];
};

export default function CampaignPerformanceReport() {
  const [period, setPeriod] = useState("30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<CampaignReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  const invalidRange = period === "custom" && (!from || !to || from > to);
  const reportScope = [period, from, to, reload];
  const [previousReportScope, setPreviousReportScope] = useState<readonly unknown[] | null>(null);
  if (previousReportScope === null || reportScope.some((value,index) => !Object.is(value, previousReportScope[index]))) {
    setPreviousReportScope(reportScope);
    setLoading(!invalidRange);
    setError(period === "custom" && from && to && from > to ? "From date must be before or equal to To date." : "");
    if (invalidRange) setRows([]);
  }

  useEffect(() => {
    if (invalidRange) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ period });
    if (period === "custom") { params.set("from", from); params.set("to", to); }
    fetch("/api/proxy/organization-dashboard/campaign-reports?" + params,
      { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async response => {
        const result: ReportResponse = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to load report");
        if (!controller.signal.aborted) setRows(result.report ?? []);
      }).catch(err => {
        if (controller.signal.aborted) return;
        setRows([]);
        setError(err instanceof Error ? err.message : "Unable to load report");
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [period, from, to, reload, invalidRange]);

  function exportCSV() {
    const headers = [
      "Campaign", "Status", "Sender Type", "Sent",
      "Delivered", "Read", "Failed", "Delivery Rate",
      "Read Rate",
    ];

    const escapeCSV = (value: string | number) => {
      const text = String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };

    const data = rows.map((item) => [
      item.name,
      item.status,
      item.senderType,
      item.sent,
      item.delivered,
      item.read,
      item.failed,
      item.deliveryRate,
      item.readRate,
    ]);

    const csv = [headers, ...data]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\\r\\n");

    const blob = new Blob(["\\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `surelysend-campaign-report-${period}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const number = (value: number) => value.toLocaleString();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Campaign Performance Report
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Performance of your organization&apos;s live campaign runs
          </p>
        </div>

        <button
          type="button"
          onClick={exportCSV}
          disabled={loading || rows.length === 0}
          className="rounded-lg border bg-white px-3 py-2 text-sm font-medium disabled:opacity-50"
        >
          Export CSV
        </button>

        <button
          type="button"
          onClick={() => setReload((value) => value + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4">
        <label className="space-y-1 text-sm">
          <span className="block text-gray-600">Date Range</span>
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            className="rounded-lg border px-3 py-2"
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="custom">Custom Range</option>
          </select>
        </label>

        {period === "custom" && (
          <>
            <label className="space-y-1 text-sm">
              <span className="block text-gray-600">From</span>
              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className="rounded-lg border px-3 py-2"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span className="block text-gray-600">To</span>
              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className="rounded-lg border px-3 py-2"
              />
            </label>
          </>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Campaign-wise Performance</h2>
          <p className="mt-1 text-xs text-gray-500">
            Includes repeated live runs created within the selected date range.
            Delivery and read rates are calculated from recorded message statuses.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                {[
                  "Campaign", "Status", "Type", "Sent",
                  "Delivered", "Read", "Failed",
                  "Delivery Rate", "Read Rate",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((item) => (
                <tr key={item.campaignId} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">
                    <Link
                      href={`/dashboard/reports/${item.campaignId}`}
                      className="text-[#00A878] hover:underline"
                    >
                      {item.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 capitalize">{item.status}</td>
                  <td className="px-4 py-3">
                    {item.senderType === "qr-session" ? "QR" : "Cloud API"}
                  </td>
                  <td className="px-4 py-3">{number(item.sent)}</td>
                  <td className="px-4 py-3">{number(item.delivered)}</td>
                  <td className="px-4 py-3">{number(item.read)}</td>
                  <td className="px-4 py-3">{number(item.failed)}</td>
                  <td className="px-4 py-3">{item.deliveryRate}%</td>
                  <td className="px-4 py-3">{item.readRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && !error && rows.length === 0 && (
            <p className="p-8 text-center text-sm text-gray-500">
              No live campaign results found for this date range.
            </p>
          )}

          {loading && (
            <p className="p-6 text-center text-sm text-gray-500">
              Loading campaign performance...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
