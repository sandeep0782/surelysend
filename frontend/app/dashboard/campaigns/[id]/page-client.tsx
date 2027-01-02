"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type Campaign = {
  _id: string;
  name: string;
  description?: string;
  senderType: "cloud-api" | "qr-session";
  templateName?: string;
  messageText?: string;
  status: string;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  scheduledAt?: string | null;
  createdAt: string;
};

export default function OrganizationCampaignDetailsPage() {
  const params = useParams<{ id: string }>();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [canStart, setCanStart] = useState(false);
  const [executionMode, setExecutionMode] = useState("");
  const [starting, setStarting] = useState(false);
  const [startMessage, setStartMessage] = useState("");
  const [startError, setStartError] = useState("");
  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch(
          `/api/proxy/organization-campaigns/${encodeURIComponent(params.id)}`,
          { credentials: "include", cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to load campaign");
        }

        if (active) setCampaign(result.campaign);

        const previewResponse = await fetch(
          `/api/proxy/organization-campaigns/${encodeURIComponent(params.id)}/execution-preview`,
          { credentials: "include", cache: "no-store" }
        );
        const previewResult = await previewResponse.json();

        if (active && previewResponse.ok) {
          setCanStart(Boolean(previewResult.preview?.canStart));
          setExecutionMode(previewResult.preview?.mode || "");
        }

      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load campaign");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [params.id]);

  async function startCampaign() {
    if (!campaign || !canStart || starting) return;

    setStartError("");
    setStartMessage("");

    const previewResponse = await fetch(
      `/api/proxy/organization-campaigns/${encodeURIComponent(params.id)}/execution-preview`,
      { credentials: "include", cache: "no-store" }
    );
    const previewResult = await previewResponse.json();

    if (!previewResponse.ok || !previewResult.preview?.canStart) {
      setStartError(previewResult.message || "Campaign cannot be started.");
      setCanStart(false);
      return;
    }

    const mode = previewResult.preview.mode;

    if (mode !== "live" && mode !== "dry_run") {
      setStartError("Invalid campaign execution mode.");
      return;
    }
    const confirmed = window.confirm(
      mode === "live"
        ? "LIVE CAMPAIGN: This will queue real WhatsApp messages to eligible recipients. Continue?"
        : "DRY RUN: This will queue a simulated campaign without sending real messages. Continue?"
    );

    if (!confirmed) return;

    setStarting(true);

    try {
      const response = await fetch(
        `/api/proxy/organization-campaigns/${encodeURIComponent(params.id)}/trigger`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expectedMode: mode }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to start campaign.");
      }

      setStartMessage(
        `Campaign run #${result.runNumber} queued for ${result.totalRecipients} recipients.`
      );
      setCanStart(false);

      const campaignResponse = await fetch(
        `/api/proxy/organization-campaigns/${encodeURIComponent(params.id)}`,
        { credentials: "include", cache: "no-store" }
      );

      if (campaignResponse.ok) {
        const updated = await campaignResponse.json();
        setCampaign(updated.campaign);
      }
    } catch (err) {
      setStartError(
        err instanceof Error ? err.message : "Unable to start campaign."
      );
    } finally {
      setStarting(false);
    }
  }

  if (loading) return <p className="text-sm text-gray-500">Loading campaign...</p>;

  if (error || !campaign) {
    return <p className="text-sm text-red-600">{error || "Campaign not found."}</p>;
  }

  return (
    <div className="space-y-5">
      <Link
        href="/dashboard/campaigns"
        className="text-sm text-[#00A878] hover:underline"
      >
        Back to Campaigns
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{campaign.name}</h1>
          <p className="text-sm text-gray-500">
            {campaign.description || "WhatsApp campaign"}
          </p>
        </div>
        <span className="rounded-full bg-gray-100 px-3 py-1 text-sm capitalize">
          {campaign.status}
        </span>
      </div>

      {canStart && (
        <div className="rounded-xl border bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Campaign Execution</h2>
              <p className="mt-1 text-sm text-gray-500">
                Mode: {executionMode === "live" ? "LIVE — real messages" : "DRY RUN — simulation"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startCampaign()}
              disabled={starting}
              className="rounded-lg bg-[#00BF83] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {starting ? "Starting..." : "Start Campaign"}
            </button>
          </div>
        </div>
      )}

      {startError && <p className="text-sm text-red-600">{startError}</p>}
      {startMessage && <p className="text-sm text-green-700">{startMessage}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Recipients", campaign.totalRecipients],
          ["Sent", campaign.sentCount],
          ["Delivered", campaign.deliveredCount],
          ["Failed", campaign.failedCount],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-white p-4">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{value ?? 0}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-white p-5">
        <h2 className="mb-4 font-semibold">Campaign Configuration</h2>

        <dl className="grid gap-4 text-sm md:grid-cols-2">
          <div>
            <dt className="text-gray-500">Sender Type</dt>
            <dd className="font-medium">
              {campaign.senderType === "qr-session" ? "WhatsApp QR" : "Meta Cloud API"}
            </dd>
          </div>

          <div>
            <dt className="text-gray-500">Created</dt>
            <dd className="font-medium">
              {new Date(campaign.createdAt).toLocaleString()}
            </dd>
          </div>

          {campaign.templateName && (
            <div>
              <dt className="text-gray-500">Template</dt>
              <dd className="font-medium">{campaign.templateName}</dd>
            </div>
          )}

          {campaign.scheduledAt && (
            <div>
              <dt className="text-gray-500">Scheduled For</dt>
              <dd className="font-medium">
                {new Date(campaign.scheduledAt).toLocaleString()}
              </dd>
            </div>
          )}
        </dl>

        {campaign.messageText && (
          <div className="mt-5">
            <h3 className="mb-2 text-sm font-medium">Message</h3>
            <div className="whitespace-pre-wrap rounded-lg bg-gray-50 p-4 text-sm">
              {campaign.messageText}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Recipients</h2>
          <Link
            href={`/dashboard/campaigns/${encodeURIComponent(params.id)}/recipients`}
            className="rounded-lg bg-[#00BF83] px-4 py-2 text-sm font-medium text-white hover:bg-[#00A878]"
          >
            Manage Recipients
          </Link>
        </div>
        <p className="mt-3 text-sm text-gray-500">
          Manage recipients, import CSV/Excel files, and select from Master Contacts
          using the Manage Recipients page.
        </p>
      </div>
    </div>
  );
}
