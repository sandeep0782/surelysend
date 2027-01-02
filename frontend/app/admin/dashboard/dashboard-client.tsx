"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2, Users, ContactRound, Layers,
  MessageCircle, Mail, PhoneCall, Workflow,
  RefreshCw, ArrowUpRight, Megaphone,
} from "lucide-react";

type Metric = number | null;

interface Channel {
  channel: string;
  total: Metric;
  active: Metric;
}

interface RecentCampaign {
  id: string;
  name: string;
  organization: string;
  status: string;
  channel: string;
  createdAt: string;
}

interface DashboardData {
  organizations: Metric;
  users: Metric;
  contacts: Metric;
  groups: Metric;
  automation: Metric;
  activeAutomation: Metric;
  channels: Channel[];
  whatsappDelivery: {
    sent: Metric;
    delivered: Metric;
    failed: Metric;
  };
  recent: RecentCampaign[];
}

const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50";

const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50";

const panel = "rounded-lg border border-gray-200 bg-white";

const destinations: Record<string, string> = {
  WhatsApp: "/admin/campaigns",
  Email: "/admin/email-campaigns",
  "Voice AI": "/admin/voice-campaigns",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [version];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setLoading(true);
    setError("");
  }
  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/proxy/admin-dashboard", {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load dashboard.");
        }
        return result.data;
      })
      .then(result => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setError(error.message || "Unable to load dashboard.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [version]);

  const format = (value?: Metric) =>
    value == null ? (loading ? "..." : "—")
      : value.toLocaleString("en-IN");

  const cards = [
    { label: "Organizations", value: data?.organizations,
      icon: Building2, href: "/admin/organizations" },
    { label: "Unified Contacts", value: data?.contacts,
      icon: ContactRound, href: "/admin/contacts" },
    { label: "Contact Groups", value: data?.groups,
      icon: Layers, href: "/admin/contacts" },
    { label: "Platform Users", value: data?.users,
      icon: Users, href: "/admin/users" },
  ];

  const actions = [
    { label: "WhatsApp Campaigns", icon: MessageCircle,
      href: "/admin/campaigns" },
    { label: "Email Campaigns", icon: Mail,
      href: "/admin/email-campaigns" },
    { label: "Voice Campaigns", icon: PhoneCall,
      href: "/admin/voice-campaigns" },
    { label: "Marketing Automation", icon: Workflow,
      href: "/admin/marketing-strategies" },
  ];

  return (
    <div className="w-full min-w-0 space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Overview
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Your marketing and communication platform at a glance.
          </p>
        </div>

        <button className={secondary} disabled={loading}
          onClick={() => setVersion(value => value + 1)}>
          <RefreshCw size={15}
            className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, href }) => (
          <Link key={label} href={href}
            className={panel + " p-4 transition-colors hover:border-emerald-400"}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-gray-500">{label}</span>
              <Icon size={19} className="text-[#00A878]" />
            </div>
            <p className="mt-3 text-2xl font-semibold">{format(value)}</p>
          </Link>
        ))}
      </div>

      <section className={panel}>
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Campaign Overview</h2>
          <p className="text-xs text-gray-500">All organizations · All time</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                {["Channel", "Total Campaigns", "Active / Scheduled", "Action"]
                  .map(label => <th key={label}
                    className="px-4 py-3 font-medium">{label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y">
              {["WhatsApp", "Email", "Voice AI"].map(channel => {
                const item = data?.channels.find(c => c.channel === channel);
                return (
                  <tr key={channel}>
                    <td className="px-4 py-3 font-medium">{channel}</td>
                    <td className="px-4 py-3">{format(item?.total)}</td>
                    <td className="px-4 py-3">{format(item?.active)}</td>
                    <td className="px-4 py-3">
                      <Link href={destinations[channel]}
                        className="inline-flex items-center gap-1 text-[#00A878]">
                        View <ArrowUpRight size={13} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className={panel + " p-4"}>
          <h2 className="text-sm font-semibold">WhatsApp Delivery</h2>
          <p className="mt-1 text-xs text-gray-500">
            Live executions only · All time
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              ["Sent", data?.whatsappDelivery.sent],
              ["Delivered", data?.whatsappDelivery.delivered],
              ["Failed", data?.whatsappDelivery.failed],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <p className="text-xs text-gray-500">{label}</p>
                <p className="mt-1 text-xl font-semibold">
                  {format(value as Metric)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={panel + " p-4"}>
          <h2 className="text-sm font-semibold">Marketing Automation</h2>
          <div className="mt-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-gray-500">Total Strategies</p>
              <p className="text-xl font-semibold">{format(data?.automation)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Active</p>
              <p className="text-xl font-semibold text-[#00A878]">
                {format(data?.activeAutomation)}
              </p>
            </div>
            <Link href="/admin/marketing-strategies" className={primary}>
              Manage
            </Link>
          </div>
        </section>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Quick Actions</h2>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {actions.map(({ label, icon: Icon, href }) => (
            <Link key={label} href={href}
              className={panel + " flex items-center gap-3 p-4 hover:border-emerald-400"}>
              <Icon size={19} className="shrink-0 text-[#00A878]" />
              <span className="text-sm font-medium">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className={panel}>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Recent Campaigns</h2>
          <Megaphone size={16} className="text-gray-400" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                {["Campaign", "Organization", "Channel", "Status", "Created"]
                  .map(label => (
                    <th key={label} className="px-4 py-3 font-medium">
                      {label}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data?.recent || []).map(item => (
                <tr key={item.channel + item.id}>
                  <td className="px-4 py-3">
                    <Link href={destinations[item.channel]}
                      className="font-medium hover:text-[#00A878]">
                      {item.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{item.organization}</td>
                  <td className="px-4 py-3">{item.channel}</td>
                  <td className="px-4 py-3 capitalize">
                    {item.status?.replace(/_/g, " ")}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
 {new Date(item.createdAt).toLocaleDateString("en-IN")}
                  </td>
                </tr>
              ))}
              {!data?.recent.length && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">
                    {loading ? "Loading campaigns..." : error
                      ? "Campaign data unavailable." : "No recent campaigns."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
