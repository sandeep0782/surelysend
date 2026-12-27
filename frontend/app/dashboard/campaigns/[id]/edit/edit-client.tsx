"use client";
import EditCampaignPage from "@/app/admin/campaigns/[campaignId]/edit/page-client";
import { useWorkspaceUser } from "@/components/organization/workspace-context";
import Link from "next/link";
export default function OrganizationCampaignEditPage() {
  const user = useWorkspaceUser();
  if (!user || user.role === "viewer") return <div className="space-y-3"><h1 className="text-2xl font-semibold">Campaign editing unavailable</h1><p className="text-sm text-gray-500">Your role has read-only access.</p><Link className="text-emerald-600" href="/dashboard/campaigns">Back to Campaigns</Link></div>;
  return <EditCampaignPage organizationMode />;
}
