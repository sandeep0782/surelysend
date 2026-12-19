"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import NewCampaignPage from "@/app/admin/campaigns/new/page-client";

export default function CreateCampaignAccess() {
  const [status, setStatus] = useState<
    "loading" | "allowed" | "denied"
  >("loading");

  useEffect(() => {
    const controller = new AbortController();

    async function checkRole() {
      try {
        const response = await fetch("/api/proxy/auth/me", {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("Unauthorized");

        const result = await response.json();
        const user = result.user;

        const allowed =
          user?.status === "active" &&
          user?.organization?.status === "active" &&
          ["organization-admin", "campaign-manager"].includes(user.role);

        if (!controller.signal.aborted) {
          setStatus(allowed ? "allowed" : "denied");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("denied");
      }
    }

    void checkRole();
    return () => controller.abort();
  }, []);

  if (status === "loading") {
    return <p className="p-6 text-sm">Checking campaign permissions...</p>;
  }

  if (status === "denied") {
    return (
      <div className="space-y-4 p-6">
        <h1 className="text-xl font-semibold">Access Denied</h1>
        <p>You do not have permission to create campaigns.</p>
        <Link href="/dashboard/campaigns" className="underline">
          Back to Campaigns
        </Link>
      </div>
    );
  }

  return <NewCampaignPage organizationMode />;
}
