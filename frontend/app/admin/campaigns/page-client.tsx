"use client";

import {
  BarChart3,
  Pencil,
  Trash2,
  Loader2,
  Send,
  CheckCircle2,
  Users,
} from "lucide-react";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { campaignApi, type Campaign } from "@/lib/campaign-api";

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

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [triggeringId, setTriggeringId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<
    Record<string, TriggerResult>
  >({});

  const loadCampaigns = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError("");

    try {
      const response = await campaignApi.list(targetPage, PAGE_SIZE);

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
  }, []);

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
        const response = await campaignApi.list(page, PAGE_SIZE);
        setCampaigns(response.campaigns);
        setPagination(response.pagination);
      } catch (error) {
        console.error("Unable to refresh campaign statuses:", error);
      }
    }, 5000);

    return () => window.clearInterval(interval);
  }, [campaigns, page]);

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


  async function handleDelete(campaign: Campaign) {
    if (deletingId || triggeringId || campaign.status !== "draft") return;

    const confirmed = window.confirm(
      `Permanently delete "${campaign.name || campaign.title || "Untitled"}" and its recipients? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(campaign._id);
    setError("");

    try {
      await campaignApi.delete(campaign._id);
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

          <Link
            href="/admin/campaigns/recipients"
            className="inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
          >
            Manage Recipients
          </Link>

          <Link
            href="/admin/campaigns/new"
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            + Create Campaign
          </Link>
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
              <th className="whitespace-nowrap p-4">Organization</th>
              <th className="whitespace-nowrap p-4">Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center">
                  Loading campaigns...
                </td>
              </tr>
            ) : campaigns.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center">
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

                    <td className="p-4">
                      {campaign.organization?.name || "—"}
                    </td>

                    <td className="min-w-[190px] p-4">
                      <div className="flex flex-nowrap items-center gap-2">

                        {["draft", "completed", "failed"].includes(campaign.status) && (
                          <Link
                            href={`/admin/campaigns/${campaign._id}/edit`}
                            title="Edit Campaign"
                            aria-label="Edit Campaign"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-muted"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                        )}

                        <Link
                          href={`/admin/campaigns/${campaign._id}`}
                          title="View Campaign Report"
                          aria-label="View Campaign Report"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-muted"
                        >
                          <BarChart3 className="h-4 w-4" />
                        </Link>

                        <Button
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
                            !canStart ||
                            Boolean(triggeringId)
                          }
                        >
                          {campaign.status === "running" ||
                          triggeringId === campaign._id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                        </Button>


                        {campaign.status === "draft" && (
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

                        {!canStart && campaign.status !== "running" && (
                          <span className="text-xs text-muted-foreground">
                            {campaign.status === "scheduled"
                              ? "Campaign is scheduled."
                              : campaign.status === "paused"
                              ? "Campaign is paused."
                              : "Campaign is not available for triggering."}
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
