"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer, LineChart, Line,
  CartesianGrid, XAxis, YAxis, Tooltip, Legend,
} from "recharts";
import {
  Users, Megaphone, Send, CheckCheck,
  Eye, CircleAlert, RefreshCw,
} from "lucide-react";

type Campaign = {
  _id: string;
  name: string;
  status: string;
  senderType: string;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  createdAt: string;
};

type DashboardData = {
  stats: {
    totalContacts: number;
    totalCampaigns: number;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
  };
  dailyPerformance: {
    date: string;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
  }[];
  recentCampaigns: Campaign[];
};

export default function OrganizationDashboard() {
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [days, setDays] = useState<7 | 30>(7);

  const fetchDashboard = useCallback((active: () => boolean = () => true) => {
    void fetch("/api/proxy/organization-workspace/summary",{credentials:"same-origin",cache:"no-store"}).then(async r=>{
      const result=await r.json(); if(!r.ok||!result.success)throw new Error("Unable to load workspace totals.");
      if (active()) setSummary(result.data);
    }).catch(e=>{ if (active()) setSummaryError(e.message); });

    return fetch("/api/proxy/organization-dashboard?days=" + days, { credentials: "include", cache: "no-store" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to load dashboard");
        if (active()) setData(result);
      }).catch(err => {
        if (active()) setError(err instanceof Error ? err.message : "Dashboard unavailable");
      }).finally(() => { if (active()) setLoading(false); });
  }, [days]);

  function loadDashboard() {
    setLoading(true);
    setError("");
    setSummaryError("");
    return fetchDashboard();
  }
  const [previousDays, setPreviousDays] = useState(days);
  if (previousDays !== days) {
    setPreviousDays(days);
    setLoading(true);
    setError("");
    setSummaryError("");
  }
  useEffect(() => {
    let active = true;
    void fetchDashboard(() => active);
    return () => { active = false; };
  }, [fetchDashboard]);

  const stats = [
    { label: "Total Contacts", value: data?.stats.totalContacts, icon: Users },
    { label: "Total Campaigns", value: data?.stats.totalCampaigns, icon: Megaphone },
    { label: "Messages Sent", value: data?.stats.sent, icon: Send },
    { label: "Delivered", value: data?.stats.delivered, icon: CheckCheck },
    { label: "Read", value: data?.stats.read, icon: Eye },
    { label: "Failed", value: data?.stats.failed, icon: CircleAlert },
    {
      label: "Delivery Rate",
      value: data?.stats.sent
        ? ((data.stats.delivered / data.stats.sent) * 100).toFixed(1) + "%"
        : "0%",
      icon: CheckCheck,
    },
    {
      label: "Read Rate",
      value: data?.stats.delivered
        ? ((data.stats.read / data.stats.delivered) * 100).toFixed(1) + "%"
        : "0%",
      icon: Eye,
    },
  ];

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Overview</h1>
          <p className="mt-1 text-sm text-gray-500">
            Your organization’s campaign, product and WhatsApp performance overview
          </p>
        </div>

        <button
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw className="size-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {summaryError && <p role="alert" className="text-sm text-red-600">{summaryError}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Email Campaigns","emailCampaigns","email-campaigns"],["Marketing Strategies","strategies","marketing-strategies"],
          ["Product Catalog","products","product-catalog"],["Collections","collections","product-collections"],
          ["Voice Agents","voiceAgents","voice-agents"],["Voice Campaigns","voiceCampaigns","voice-campaigns"],
        ].map(([label,key,path])=><Link key={key} href={"/dashboard/"+path} className="rounded-lg border p-4 hover:border-emerald-400"><p className="text-sm text-gray-500">{label}</p><p className="mt-2 text-2xl font-semibold">{summary?.[key]?.toLocaleString("en-IN") ?? "—"}</p></Link>)}
      </div>
      <h2 className="font-semibold">WhatsApp Performance</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">{label}</span>
              <Icon className="size-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-semibold">
              {loading ? "..." : typeof value === "number" ? value.toLocaleString() : value ?? "—"}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-white p-4 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-gray-900">Campaign Performance</h2>
            <p className="mt-1 text-sm text-gray-500">
              Daily WhatsApp message activity (UTC)
            </p>
          </div>
          <div className="flex gap-2">
            {([7, 30] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setDays(period)}
                className={`rounded-lg px-3 py-1.5 text-sm ${
                  days === period
                    ? "bg-emerald-600 text-white"
                    : "border bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {period} Days
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data?.dailyPerformance ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => value.slice(5)}
                tick={{ fontSize: 11 }}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="sent" stroke="#059669" strokeWidth={2} dot={false} name="Sent" />
              <Line type="monotone" dataKey="delivered" stroke="#2563eb" strokeWidth={2} dot={false} name="Delivered" />
              <Line type="monotone" dataKey="read" stroke="#9333ea" strokeWidth={2} dot={false} name="Read" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-5">
          <h2 className="font-semibold">Recent Campaigns</h2>
          <p className="mt-1 text-sm text-gray-500">
            Latest campaigns belonging to your organization
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="px-5 py-3">Campaign</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3 text-right tabular-nums" style={{ textAlign: "right" }}>Sent</th>
                <th className="px-5 py-3 text-right tabular-nums" style={{ textAlign: "right" }}>Delivered</th>
                <th className="px-5 py-3 text-right tabular-nums" style={{ textAlign: "right" }}>Failed</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data?.recentCampaigns ?? []).map((campaign) => (
                <tr key={campaign._id}>
                  <td className="px-5 py-4 font-medium">{campaign.name}</td>
                  <td className="px-5 py-4 capitalize">{campaign.status}</td>
                  <td className="px-5 py-4">
                    {campaign.senderType === "qr-session" ? "QR" : "Cloud API"}
                  </td>
                  <td className="px-5 py-4 text-right tabular-nums" style={{ textAlign: "right" }}>{campaign.sentCount}</td>
                  <td className="px-5 py-4 text-right tabular-nums" style={{ textAlign: "right" }}>{campaign.deliveredCount}</td>
                  <td className="px-5 py-4 text-right tabular-nums" style={{ textAlign: "right" }}>{campaign.failedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && !data?.recentCampaigns.length && (
            <p className="p-8 text-center text-sm text-gray-500">
              No campaigns found for this organization.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
