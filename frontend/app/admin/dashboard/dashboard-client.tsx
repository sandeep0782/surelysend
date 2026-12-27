"use client";



import { useEffect, useState } from "react";
import {
  Building2,
  Users,
  Megaphone,
  MessageSquareText,
} from "lucide-react";

import { organizationApi } from "@/lib/organization-api";
import { userApi } from "@/lib/user-api";
import { campaignApi } from "@/lib/campaign-api";

export default function DashboardPage() {
  const [counts, setCounts] = useState({
    organizations: 0,
    users: 0,
    campaigns: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const [organizations, users, campaigns] = await Promise.all([
          organizationApi.list(),
          userApi.list(),
          campaignApi.list(1, 1),
        ]);

        if (!active) return;

        setCounts({
          organizations: organizations.length,
          users: users.total,
          campaigns: campaigns.pagination.total,
        });
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load dashboard"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => { active = false; };
  }, []);

  const stats = [
    { label: "Organizations", value: counts.organizations, icon: Building2 },
    { label: "Total Users", value: counts.users, icon: Users },
    { label: "Campaigns", value: counts.campaigns, icon: Megaphone },
    { label: "Messages Sent", value: null, icon: MessageSquareText },
  ];

  return (
    <div className="w-full min-w-0 space-y-7 ss-admin-page">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#24242B]">
          Overview
        </h1>
        <p className="mt-1 text-[13px] text-[#888894]">
          Your platform at a glance.
        </p>
      </div>

      {error && (
        <p className="text-sm text-red-600">
          Dashboard error: {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-lg border border-[#EAEAEE] bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#858590]">
                  {stat.label}
                </span>
                <Icon className="size-4 text-[#9999A3]" />
              </div>
              <div className="mt-4 text-[28px] font-semibold tracking-tight text-[#292932]">
                {loading ? "..." : stat.value ?? "—"}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border border-[#EAEAEE] bg-white p-6">
        <h2 className="text-[14px] font-semibold text-[#303039]">
          Platform Activity
        </h2>
        <p className="mt-2 text-[13px] text-[#92929D]">
          Message delivery analytics will appear here once connected.
        </p>
      </div>
    </div>
  );
}
