"use client";

import { Users as CampaignRecipientsIcon } from "lucide-react";

import {
  BarChart3,
  Pencil,
  Trash2,
  Loader2,
  Send,
  CheckCircle2,
  Users,
  Pause,
  Play,
  Square,
  Ban,
} from "lucide-react";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { campaignApi, type Campaign } from "@/lib/campaign-api";
import { organizationCampaignApi } from "@/lib/organization-campaign-api";
import { whatsAppQrApi } from "@/lib/whatsapp-qr-api";

const PAGE_SIZE = 10;

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface TriggerResult {
  runId: string;
  runNumber: number;
  totalRecipients: number;
}

export default function CampaignsPage({
  organizationMode = false,
}: {
  organizationMode?: boolean;
} = {}) {
  const [canManageOrganizationCampaigns, setCanManageOrganizationCampaigns] =
    useState(false);

  useEffect(() => {
    if (!organizationMode) return;

    let active = true;

    fetch("/api/proxy/auth/me", {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load user role");
        return response.json();
      })
      .then((result) => {
        if (!active) return;
        const role = result.user?.role;
        setCanManageOrganizationCampaigns(
          role === "organization-admin" || role === "campaign-manager",
        );
      })
      .catch(() => {
        if (active) setCanManageOrganizationCampaigns(false);
      });

    return () => {
      active = false;
    };
  }, [organizationMode]);

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });

  const [page, setPage] = useState(1);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  function nextSendLabel(campaign: Campaign): string {
    if (campaign.status === "completed") return "Completed";
    if (campaign.status === "paused") return "Paused";
    if (campaign.status !== "running") return "—";

    const run = campaign.latestRun;
    if (!run) return "Waiting for schedule";
    if (run.mode !== "live") return "—";

    if (run.qrProcessingRecipient) return "Sending…";

    if (!run.nextSendAt || nowMs === null) {
      return "Waiting for schedule";
    }

    const target = Date.parse(run.nextSendAt);
    if (!Number.isFinite(target)) return "Waiting for schedule";

    const seconds = Math.max(0, Math.ceil((target - nowMs) / 1000));
    if (seconds === 0) return "Waiting for worker";

    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
  }
  const [loading, setLoading] = useState(true);
  const [triggeringId, setTriggeringId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [controllingId, setControllingId] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<
    Record<string, TriggerResult>
  >({});

  const loadCampaigns = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError("");

    try {
      const response = organizationMode
        ? await organizationCampaignApi.list(targetPage, PAGE_SIZE)
        : await campaignApi.list(targetPage, PAGE_SIZE);

      setCampaigns(response.campaigns);
      setPagination(response.pagination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load campaigns"
      );
    } finally {
      setLoading(false);
    }
  }, [organizationMode]);

  useEffect(() => {
    void loadCampaigns(page);
  }, [page, loadCampaigns]);

  // Refresh campaign statuses every 5 seconds while runs are active.
  useEffect(() => {
    if (!campaigns.some((campaign) => campaign.status === "running")) {
      return;
    }

    const interval = window.setInterval(async () => {
      try {
        const response = organizationMode
          ? await organizationCampaignApi.list(page, PAGE_SIZE)
          : await campaignApi.list(page, PAGE_SIZE);
        setCampaigns(response.campaigns);
        setPagination(response.pagination);
      } catch (error) {
        console.error("Unable to refresh campaign statuses:", error);
      }
    }, 5000);

    return () => window.clearInterval(interval);
  }, [campaigns, page]);

  async function handleQrSingleSend(campaign: Campaign) {
    if (triggeringId) return;

    setError("");

    try {
      const result = await campaignApi.getCampaign(campaign._id);
      const details = result.campaign;

      if (details.senderType !== "qr-session") {
        throw new Error("This is not a QR campaign.");
      }

      const connectionId =
        typeof details.whatsAppQrConnection === "string"
          ? details.whatsAppQrConnection
          : details.whatsAppQrConnection?._id;
      const organizationId = details.organization?._id;

      if (!connectionId || !organizationId) {
        throw new Error("QR connection or organization is missing.");
      }

      const message = details.messageText?.trim() || "";
      const imageUrl = details.headerImageUrl?.trim() || "";

      if (!message && !imageUrl) {
        throw new Error("Campaign has no message or image.");
      }

      const to = window.prompt(
        "Enter ONE recipient number with country code (digits only):"
      );

      if (to === null) return;

      const recipient = to.trim();

      if (!/^[1-9][0-9]{7,14}$/.test(recipient)) {
        throw new Error("Enter a valid number with country code, without + or spaces.");
      }

      const confirmed = window.confirm(
        `Send this QR campaign message to ${recipient} only?`
      );

      if (!confirmed) return;

      setTriggeringId(campaign._id);

      const response = imageUrl
        ? await whatsAppQrApi.sendImage(
            connectionId,
            recipient,
            imageUrl,
            message,
            organizationId
          )
        : await whatsAppQrApi.sendTest(
            connectionId,
            recipient,
            message,
            organizationId
          );

      window.alert(
        `Message submitted to ${recipient}. Status: ${response.status}`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "QR message sending failed."
      );
    } finally {
      setTriggeringId("");
    }
  }

  async function handleOrganizationTrigger(campaign: Campaign) {
    if (triggeringId) return;

    setTriggeringId(campaign._id);
    setError("");

    try {
      const result = await organizationCampaignApi.executionPreview(campaign._id);

      if (!result.preview.canStart) {
        throw new Error("You do not have permission to start this campaign.");
      }

      const confirmed = window.confirm(
        result.preview.mode === "live"
          ? "LIVE CAMPAIGN: This will queue real WhatsApp messages. Continue?"
          : "DRY RUN: This will simulate sending without real messages. Continue?"
      );

      if (!confirmed) return;

      const started = await organizationCampaignApi.trigger(campaign._id, result.preview.mode);
      await loadCampaigns(page);
      window.alert(`Campaign run #${started.runNumber} queued successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start campaign");
    } finally {
      setTriggeringId("");
    }
  }

  async function handleTrigger(campaign: Campaign) {
    if (triggeringId) return;

    const confirmed = window.confirm(
      `Create a new run for "${campaign.name || campaign.title}"?`
    );

    if (!confirmed) return;

    setTriggeringId(campaign._id);
    setError("");

    try {
      const response = await campaignApi.trigger(campaign._id);

      setResults((previous) => ({
        ...previous,
        [campaign._id]: {
          runId: response.runId,
          runNumber: response.runNumber,
          totalRecipients: response.totalRecipients,
        },
      }));

      await loadCampaigns(page);
      window.alert(`Run #${response.runNumber} started successfully`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to trigger campaign"
      );
    } finally {
      setTriggeringId("");
    }
  }


  async function handleControl(
    campaign: Campaign,
    action: "pause" | "resume" | "stop"
  ) {
    if (controllingId || triggeringId) return;

    const label = action === "stop" ? "permanently STOP" : action;
    const confirmed = window.confirm(
      `Do you want to ${label} "${campaign.name || campaign.title}"?` +
      (action === "stop"
        ? " This run cannot be resumed. Existing reports will be preserved."
        : "")
    );
    if (!confirmed) return;

    setControllingId(campaign._id);
    setError("");
    try {
      if (organizationMode) {
        await organizationCampaignApi.control(campaign._id, action);
      } else {
        await campaignApi.control(campaign._id, action);
      }
      await loadCampaigns(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setControllingId("");
    }
  }

  async function handleDelete(campaign: Campaign) {
    if (deletingId || triggeringId || campaign.status !== "draft") return;

    const confirmed = window.confirm(
      `Permanently delete "${campaign.name || campaign.title || "Untitled"}" and its recipients? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(campaign._id);
    setError("");

    try {
      if (organizationMode) {
        await organizationCampaignApi.delete(campaign._id);
      } else {
        await campaignApi.delete(campaign._id);
      }
      await loadCampaigns(page);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete campaign"
      );
    } finally {
      setDeletingId("");
    }
  }

  function canTrigger(status: string) {
    return ["draft", "completed", "failed"].includes(status);
  }

  return (
    <div className="w-full min-w-0 space-y-6">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Campaign Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage campaigns, trigger runs and monitor delivery.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadCampaigns(page)}
            disabled={loading}
            className="rounded-md border px-4 py-2 text-sm disabled:opacity-50"
          >
            Refresh
          </button>



          {(!organizationMode || canManageOrganizationCampaigns) && (
            <Link
              href={organizationMode ? "/dashboard/campaigns/new" : "/admin/campaigns/new"}
              className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              + Create Campaign
            </Link>
          )}
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            Total Campaigns
          </p>
          <p className="mt-2 text-2xl font-bold">
            {pagination.total}
          </p>
        </div>

        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            Current Page
          </p>
          <p className="mt-2 text-2xl font-bold">
            {page} / {Math.max(1, pagination.totalPages)}
          </p>
        </div>

        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            Showing Campaigns
          </p>
          <p className="mt-2 text-2xl font-bold">
            {campaigns.length}
          </p>
        </div>
      </div>

      {/* Errors */}
      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Campaign Table */}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="whitespace-nowrap p-4">Campaign</th>
              <th className="whitespace-nowrap p-4">Created</th>
              <th className="whitespace-nowrap p-4">Status</th>
              <th className="whitespace-nowrap p-4">Recipients</th>
              <th className="w-[160px] min-w-[160px] whitespace-nowrap p-4">Next Send</th>
              <th className="whitespace-nowrap p-4">Organization</th>
              <th className="whitespace-nowrap p-4">Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center">
                  Loading campaigns...
                </td>
              </tr>
            ) : campaigns.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center">
                  No campaigns found.
                </td>
              </tr>
            ) : (
              campaigns.map((campaign) => {
                const canStart = canTrigger(campaign.status);

                return (
                  <tr
                    key={campaign._id}
                    className="border-t hover:bg-muted/30"
                  >
                    <td className="min-w-[190px] p-4">
                      <p className="font-semibold">
                        {campaign.name || campaign.title || "Untitled"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        ID: {campaign._id}
                      </p>
                    </td>

                    <td className="whitespace-nowrap p-4">
                      {new Date(campaign.createdAt).toLocaleDateString()}
                    </td>

                    <td className="p-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                          campaign.status === "completed"
                            ? "border-green-200 bg-green-100 text-green-700"
                            : campaign.status === "running"
                            ? "border-blue-200 bg-blue-100 text-blue-700"
                            : campaign.status === "failed"
                            ? "border-red-200 bg-red-100 text-red-700"
                            : campaign.status === "scheduled"
                            ? "border-purple-200 bg-purple-100 text-purple-700"
                            : campaign.status === "paused"
                            ? "border-orange-200 bg-orange-100 text-orange-700"
                            : campaign.status === "cancelled"
                            ? "border-gray-300 bg-gray-100 text-gray-600"
                            : "border-yellow-200 bg-yellow-100 text-yellow-700"
                        }`}
                      >
                        {campaign.status.toUpperCase()}
                      </span>
                    </td>

                    <td className="p-4 font-medium tabular-nums">
                      {campaign.totalRecipients ?? 0}
                    </td>

                    <td className="whitespace-nowrap p-4 font-medium tabular-nums">
                      <span className="inline-block w-[120px] whitespace-nowrap text-left tabular-nums">{nextSendLabel(campaign)}</span>
                    </td>

                    <td className="p-4">
                      {organizationMode ? "Your Organization" : campaign.organization?.name || "—"}
                    </td>

                    <td className="min-w-[190px] p-4">
                      <div className="flex flex-nowrap items-center gap-2">
                          {!organizationMode && (
                            <Link
                              href={
                                "/admin/campaigns/recipients?campaignId=" +
                                encodeURIComponent(campaign._id)
                              }
                              title="Manage Recipients"
                              aria-label="Manage Recipients"
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border hover:bg-muted"
                            >
                              <CampaignRecipientsIcon size={16} />
                            </Link>
                          )}


                        {(!organizationMode || canManageOrganizationCampaigns) &&
                          campaign.senderType === "qr-session" &&
                          ["running", "paused"].includes(campaign.status) && (
                          <>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              title={campaign.status === "running" ? "Pause" : "Resume"}
                              aria-label={campaign.status === "running" ? "Pause" : "Resume"}
                              disabled={Boolean(controllingId || triggeringId)}
                              onClick={() => void handleControl(
                                campaign,
                                campaign.status === "running" ? "pause" : "resume"
                              )}
                            >
                              {campaign.status === "running"
                                ? <Pause className="h-4 w-4 text-amber-600" />
                                : <Play className="h-4 w-4 text-green-600" />}
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              title="Stop campaign permanently"
                              aria-label="Stop campaign permanently"
                              disabled={Boolean(controllingId || triggeringId)}
                              onClick={() => void handleControl(campaign, "stop")}
                            >
                              <Square className="h-4 w-4 text-red-600" />
                            </Button>
                          </>
                        )}

                        {["draft", "completed", "failed"].includes(campaign.status) &&
                          (!organizationMode || canManageOrganizationCampaigns) && (
                          <Link
                            href={
                              organizationMode
                                ? `/dashboard/campaigns/${campaign._id}/edit`
                                : `/admin/campaigns/${campaign._id}/edit`
                            }
                            title="Edit Campaign"
                            aria-label="Edit Campaign"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-muted"
                          >
                            <Pencil className="h-4 w-4 text-blue-600" />
                          </Link>
                        )}

                        <Link
                          href={organizationMode ? `/dashboard/campaigns/${campaign._id}/reports` : `/admin/campaigns/${campaign._id}`}
                          title="View Campaign Report"
                          aria-label="View Campaign Report"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-muted"
                        >
                          <BarChart3 className="h-4 w-4 text-purple-600" />
                        </Link>

                        {!organizationMode && <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          title={
                            campaign.status === "running"
                              ? "Campaign is running"
                              : "Trigger Campaign"
                          }
                          aria-label={
                            campaign.status === "running"
                              ? "Campaign is running"
                              : "Trigger Campaign"
                          }
                          className="h-9 w-9"
                          onClick={() => void handleTrigger(campaign)}
                          disabled={
                            campaign.senderType === "qr-session"
                              ? Boolean(triggeringId) ||
                                !["draft", "completed", "failed"].includes(campaign.status)
                              : !canStart || Boolean(triggeringId)
                          }
                        >
                          {campaign.status === "running" ||
                          triggeringId === campaign._id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4 text-green-600" />
                          )}
                        </Button>}


                        {organizationMode && canManageOrganizationCampaigns && canTrigger(campaign.status) && (
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            title={campaign.status === "draft" ? "Start Campaign" : "Run Again"}
                            aria-label={campaign.status === "draft" ? "Start Campaign" : "Run Again"}
                            disabled={Boolean(triggeringId)}
                            onClick={() => void handleOrganizationTrigger(campaign)}
                          >
                            {triggeringId === campaign._id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="h-4 w-4 text-green-600" />
                            )}
                          </Button>
                        )}

                        {organizationMode && canManageOrganizationCampaigns && campaign.status === "draft" && (
                          <Link
                            href={`/dashboard/campaigns/${encodeURIComponent(campaign._id)}/contacts`}
                            title="Add Contacts"
                            aria-label="Add Contacts"
                            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-200 px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                          >
                            <Users className="h-4 w-4" />
                            Add Contacts
                          </Link>
                        )}

                        {(!organizationMode || canManageOrganizationCampaigns) &&
                          campaign.status === "draft" && (
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            title="Delete Campaign"
                            aria-label="Delete Campaign"
                            className="h-9 w-9 text-red-600 hover:text-red-700"
                            onClick={() => void handleDelete(campaign)}
                            disabled={Boolean(deletingId || triggeringId)}
                          >
                            {deletingId === campaign._id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        )}

                        {!organizationMode && !canStart && campaign.status !== "running" && (
                          <span
                            className="inline-flex items-center text-red-600"
                            title={
                              campaign.status === "scheduled"
                                ? "Campaign is scheduled."
                                : campaign.status === "paused"
                                ? "Campaign is paused."
                                : "Campaign cannot be started in its current status."
                            }
                            aria-label="Cannot Start"
                          >
                            <Ban className="h-4 w-4 text-red-600" />
                          </span>
                        )}



                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Showing {campaigns.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
          {" - "}
          {Math.min(page * PAGE_SIZE, pagination.total)}
          {" of "}
          {pagination.total} campaigns
        </p>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={loading || page <= 1}
            onClick={() => setPage((value) => value - 1)}
          >
            Previous
          </Button>

          <span className="px-2 text-sm">
            Page {page} of {Math.max(1, pagination.totalPages)}
          </span>

          <Button
            variant="outline"
            size="sm"
            disabled={
              loading || page >= pagination.totalPages
            }
            onClick={() => setPage((value) => value + 1)}
          >
            Next
          </Button>
        </div>
      </div>

    </div>
  );
}
