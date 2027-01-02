"use client";
import { useClientClock } from "@/lib/use-client-clock";

import { createPortal } from "react-dom";

import { Users as CampaignActionUsers, BarChart3 as CampaignActionBarChart3, RefreshCw as CampaignActionRefreshCw, Play as CampaignActionPlay } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import {
  controlVoiceCampaign,
  type VoiceCampaignControlAction,
} from "@/lib/voice-campaign-api";

import {
  Pause as PauseCampaignIcon,
  Play as ResumeCampaignIcon,
  Square as CancelCampaignIcon,
} from "lucide-react";

import { useEffect, useState } from "react";
import { organizationApi, type Organization } from "@/lib/organization-api";
import VoiceCampaignContacts from "./voice-campaign-contacts";
import VoiceCampaignReports from "./voice-campaign-reports";
import {
  startVoiceCampaign,
  retriggerVoiceCampaign,
  scheduleVoiceCampaign,
  cancelVoiceCampaignSchedule,
} from "@/lib/voice-campaign-api";

import { CalendarClock, CalendarX } from "lucide-react";
import {
  PhoneCall,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  listVoiceCampaigns,
  listAllAdminVoiceCampaigns,
  createVoiceCampaign,
  updateVoiceCampaign,
  deleteVoiceCampaign,
  defaultVoiceCampaignInput,
  type VoiceCampaign,
  type VoiceCampaignInput,
} from "@/lib/voice-campaign-api";

import {
  listVoiceAgents,
  type VoiceAgent,
} from "@/lib/voice-agent-api";

type Props = {
  organizationId?: string;
  organizationName?: string;
  globalAdmin?: boolean;
  headerActions?: HTMLDivElement | null;
};

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-gray-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A878] px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50";

function agentName(campaign: VoiceCampaign) {
  return typeof campaign.voiceAgent === "object"
    ? campaign.voiceAgent?.name || "Unavailable agent"
    : "Voice agent";
}

function formatDate(value: string | null) {
  if (!value) return "Not scheduled";

  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function localDate(value: string | null) {
  if (!value) return "";

  const date = new Date(value);

  return new Date(
    date.getTime() + 330 * 60 * 1000
  ).toISOString().slice(0, 16);
}

export default function VoiceCampaignManager({
  organizationId,
  organizationName,
  globalAdmin = false,
  headerActions,
}: Props) {
  return (
    <CampaignWorkspace
      key={globalAdmin ? "global-admin" : organizationId || "organization"}
      globalAdmin={globalAdmin}
      headerActions={headerActions}
      organizationId={organizationId}
      organizationName={organizationName}
    />
  );
}

function CampaignWorkspace({
  organizationId,
  organizationName,
  globalAdmin = false,
  headerActions,
}: Props) {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [formOrganizationId, setFormOrganizationId] = useState("");
  const [agentsLoading, setAgentsLoading] = useState(false);

  const agentOrganizationId = globalAdmin
    ? formOrganizationId
    : organizationId;

  function campaignOrganization(campaign: VoiceCampaign) {
    return globalAdmin ? campaign.organization : organizationId;
  }

  function campaignManageable(campaign: VoiceCampaign) {
    return canManage &&
      (campaign.executionMode !== "telephone_live" || globalAdmin) &&
      (!globalAdmin || campaign.organizationStatus === "active");
  }

  const [error, setError] = useState("");
  const nowMs = useClientClock();

  useEffect(() => {
    if (!globalAdmin) return;

    let ignore = false;

    organizationApi.list()
      .then(items => {
        if (!ignore) setOrganizations(items);
      })
      .catch(() => {
        if (!ignore) setError("Unable to load organizations.");
      });

    return () => { ignore = true; };
  }, [globalAdmin]);

  const [campaigns, setCampaigns] = useState<VoiceCampaign[]>([]);
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [canManage, setCanManage] = useState(false);
  const [telephoneSimulationEnabled, setTelephoneSimulationEnabled] =
    useState(false);
  const [liveCallingEnabled, setLiveCallingEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VoiceCampaign | null>(null);
  const [contactCampaign, setContactCampaign] = useState<VoiceCampaign | null>(null);
  const [reportCampaign, setReportCampaign] = useState<VoiceCampaign | null>(null);

  const [form, setForm] = useState<VoiceCampaignInput>({
    ...defaultVoiceCampaignInput,
  });

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [page, organizationId, globalAdmin, refresh];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setLoading(true);
    setError("");
  }
  useEffect(() => {
    const controller = new AbortController();

    (globalAdmin
      ? listAllAdminVoiceCampaigns(page, controller.signal)
      : listVoiceCampaigns(page, organizationId, controller.signal))
      .then(result => {
        if (controller.signal.aborted) return;

        setCampaigns(result.campaigns);
        setTotal(result.total);
        setPageSize(result.pageSize);
        setLiveCallingEnabled(Boolean(result.liveCallingEnabled));
        setCanManage(result.canManage);
        setTelephoneSimulationEnabled(
          result.telephoneSimulationEnabled === true
        );
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;

        setCampaigns([]);
        setCanManage(false);
        setTelephoneSimulationEnabled(false);
        setError(err instanceof Error ? err.message : "Unable to load campaigns.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [page, organizationId, globalAdmin, refresh]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [agentOrganizationId, globalAdmin, refresh];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    setAgents([]); setAgentsLoading(!(globalAdmin && !agentOrganizationId));
  }
  useEffect(() => {
    const controller = new AbortController();

    if (globalAdmin && !agentOrganizationId) {

      return () => controller.abort();
    }

    async function loadAgents() {
      try {
        const first = await listVoiceAgents(
          1,
          controller.signal,
          agentOrganizationId,
        );

        const items = [...first.agents];

        const pages = Math.ceil(first.total / first.pageSize);

        for (let p = 2; p <= pages; p++) {
          const result = await listVoiceAgents(
            p,
            controller.signal,
            agentOrganizationId,
          );

          items.push(...result.agents);
        }

        if (!controller.signal.aborted) setAgents(items);
      } catch {
        if (!controller.signal.aborted) {
          setAgents([]);
          setError("Unable to load voice agents.");
        }
      } finally {
        if (!controller.signal.aborted) setAgentsLoading(false);
      }
    }

    void loadAgents();

    return () => controller.abort();
  }, [agentOrganizationId, globalAdmin, refresh]);

  function openCreate() {
    setFormOrganizationId("");
    setEditing(null);
    setForm({ ...defaultVoiceCampaignInput });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function openEdit(campaign: VoiceCampaign) {
    if (!campaignManageable(campaign)) return;
    setFormOrganizationId(campaign.organization);
    setEditing(campaign);

    setForm({
      executionMode: campaign.executionMode,
      name: campaign.name,
      description: campaign.description || "",
      voiceAgent:
        typeof campaign.voiceAgent === "string"
          ? campaign.voiceAgent
          : campaign.voiceAgent?._id || "",
      scheduledAt: campaign.scheduledAt,
      timezone: "Asia/Kolkata",
      callingWindowStart: campaign.callingWindowStart,
      callingWindowEnd: campaign.callingWindowEnd,
      maxAttempts: campaign.maxAttempts,
      retryIntervalMinutes: campaign.retryIntervalMinutes,
      maxCallDurationSeconds: campaign.maxCallDurationSeconds,
      dailyCallLimit: campaign.dailyCallLimit,
    });

    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function change<K extends keyof VoiceCampaignInput>(
    key: K,
    value: VoiceCampaignInput[K],
  ) {
    setForm(previous => ({ ...previous, [key]: value }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      form.scheduledAt &&
      (
        !Number.isFinite(Date.parse(form.scheduledAt)) ||
        Date.parse(form.scheduledAt) <= Date.now()
      )
    ) {
      setNotice("");
      setError("Scheduled time has already passed. Please select a future date and time (IST).");
      return;
    }

    if (saving || !canManage) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (editing) {
        await updateVoiceCampaign(editing._id, form, campaignOrganization(editing));
        setNotice("Voice campaign updated successfully.");
      } else {
        if (globalAdmin && !formOrganizationId) {
          throw new Error("Select an organization.");
        }
        await createVoiceCampaign(form, agentOrganizationId);
        setNotice("Voice campaign created successfully.");
        setPage(1);
      }

      setFormOpen(false);
      setEditing(null);
      setRefresh(value => value + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to save campaign.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(campaign: VoiceCampaign) {
    if (saving || !canManage) return;

    if (!window.confirm("Delete campaign: " + campaign.name + "?")) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await deleteVoiceCampaign(campaign._id, campaignOrganization(campaign));
      setNotice("Voice campaign deleted.");
      if (campaigns.length === 1 && page > 1) {
        setPage(value => value - 1);
      }
      setRefresh(value => value + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to delete campaign.");
    } finally {
      setSaving(false);
    }
  }

  async function retriggerCampaign(campaign: VoiceCampaign) {
    if ((campaign.totalRecipients ?? 0) === 0) {
      setNotice("");
      setError("Add at least one contact before executing this campaign.");
      return;
    }

    if (
      saving ||
      !canManage ||
      !["completed", "failed", "cancelled"].includes(campaign.status)
    ) return;

    const confirmed = window.confirm(
      campaign.executionMode === "telephone_live"
        ? "Retrigger live campaign: " + campaign.name +
          "? Up to " + (campaign.totalRecipients ?? 0) +
          " eligible recipients will be called sequentially. Confirm that they have agreed to telephone calls. Actual charges apply. Previous reports will be preserved."
        : "Retrigger campaign: " + campaign.name +
          "? A new " +
          (campaign.executionMode === "telephone_simulation"
            ? "telephone simulation"
            : "dry-run") +
          " execution will be created. Previous reports will be preserved. No actual calls will be made."
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await retriggerVoiceCampaign(
        campaign._id,
        campaignOrganization(campaign),
        campaign.executionMode || "dry_run",
      );

      setNotice(
        "Campaign retriggered successfully. Run #" +
        result.runNumber +
        " with " +
        result.totalRecipients +
        " recipients."
      );

      setRefresh(value => value + 1);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrigger voice campaign."
      );

      setRefresh(value => value + 1);
    } finally {
      setSaving(false);
    }
  }

  async function scheduleCampaign(campaign: VoiceCampaign) {
    if ((campaign.totalRecipients ?? 0) === 0) {
      setNotice("");
      setError("Add at least one contact before executing this campaign.");
      return;
    }

    if (saving || !canManage || campaign.status !== "draft") return;

    if (!campaign.scheduledAt) {
      setNotice("");
      setError("Edit the campaign and select a scheduled date and time first.");
      return;
    }

    if (new Date(campaign.scheduledAt).getTime() <= Date.now()) {
      setNotice("");
      setError("Scheduled time has already passed. Please select a future date and time (IST).");
      return;
    }

    const scheduledTime = new Date(
      campaign.scheduledAt
    ).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    });

    if (!window.confirm(
      "Schedule " + campaign.name + " for " +
      scheduledTime + " IST? Mode: " +
      (campaign.executionMode === "telephone_live"
        ? "Live Telephone Campaign. Eligible recipients will be called sequentially. Confirm that recipients have agreed to telephone calls. Actual charges apply."
        : campaign.executionMode === "telephone_simulation"
          ? "Telephone Simulation. No actual calls will be made."
          : "Dry Run. No actual calls will be made.")
    )) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await scheduleVoiceCampaign(
        campaign._id,
        campaign.scheduledAt,
        campaignOrganization(campaign),
        campaign.executionMode || "dry_run",
      );

      setNotice(
        "Campaign scheduled successfully for " +
        new Date(result.scheduledAt).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
        }) + " IST."
      );

      setRefresh(value => value + 1);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to schedule campaign."
      );
      setRefresh(value => value + 1);
    } finally {
      setSaving(false);
    }
  }

  async function cancelSchedule(campaign: VoiceCampaign) {
    if (
      saving ||
      !canManage ||
      campaign.status !== "scheduled"
    ) return;

    if (!window.confirm(
      "Cancel the schedule for " + campaign.name +
      "? The campaign will return to draft."
    )) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await cancelVoiceCampaignSchedule(
        campaign._id,
        campaignOrganization(campaign),
      );

      setNotice("Schedule cancelled. Campaign returned to draft.");
      setRefresh(value => value + 1);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to cancel schedule."
      );
      setRefresh(value => value + 1);
    } finally {
      setSaving(false);
    }
  }

  async function executeCampaignControl(
    campaign: VoiceCampaign,
    action: VoiceCampaignControlAction,
  ) {
    if (saving || loading || formOpen || !canManage) return;

    const allowed =
      action === "pause"
        ? campaign.status === "running"
        : action === "resume"
          ? campaign.status === "paused"
          : ["running", "paused"].includes(campaign.status);

    if (!allowed) return;

    const messages = {
      pause: "Pause this campaign? Completed recipients will be preserved.",
      resume: "Resume this campaign? Remaining recipients will continue in the same run.",
      cancel: "Cancel this campaign permanently? Unfinished recipients will be cancelled. Previous results will be preserved.",
    };

    if (!window.confirm(
      campaign.name + ": " + messages[action]
    )) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await controlVoiceCampaign(
        campaign._id,
        action,
        campaignOrganization(campaign),
      );

      if (result.controlPending) {
        setNotice("Control request accepted. The current call will finish before the campaign pauses or stops.");
        return;
      }

      const labels = {
        pause: "Campaign paused successfully.",
        resume: "Campaign resumed successfully.",
        cancel: "Campaign cancelled successfully.",
      };

      setCampaigns(previous =>
        previous.map(item =>
          item._id === campaign._id
            ? { ...item, status: result.campaignStatus }
            : item
        )
      );

      setNotice(
        labels[action] + " Run #" + result.runNumber
      );

    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update campaign execution."
      );
    } finally {
      setRefresh(value => value + 1);
      setSaving(false);
    }
  }

  async function startCampaign(campaign: VoiceCampaign) {
    if ((campaign.totalRecipients ?? 0) === 0) {
      setNotice("");
      setError("Add at least one contact before executing this campaign.");
      return;
    }

    if (saving || !canManage || campaign.status !== "draft") return;

    const confirmed = window.confirm(
      campaign.executionMode === "telephone_live"
        ? "Start live campaign: " + campaign.name +
          "? Selected eligible contacts will be called sequentially. Confirm that recipients have agreed to telephone calls. Plivo and Gemini charges apply."
        : "Start " +
          (campaign.executionMode === "telephone_simulation"
            ? "telephone simulation"
            : "dry-run") +
          " campaign: " + campaign.name +
          "? No actual telephone calls will be made."
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await startVoiceCampaign(
        campaign._id,
        campaignOrganization(campaign),
        campaign.executionMode || "dry_run",
      );

      setNotice(
        "Campaign queued successfully. Run #" +
        result.runNumber +
        " with " +
        result.totalRecipients +
        " recipients."
      );

      setRefresh(value => value + 1);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start voice campaign."
      );

      setRefresh(value => value + 1);
    } finally {
      setSaving(false);
    }
  }

  const hasRunningCampaign = campaigns.some(
    campaign => ["running", "scheduled", "paused"].includes(campaign.status)
  );

  useEffect(() => {
    if (!hasRunningCampaign || loading || saving) return;

    const timer = window.setTimeout(() => {
      setRefresh(value => value + 1);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [hasRunningCampaign, loading, saving, refresh]);

  useEffect(() => {
    function refreshOnFocus() {
      if (!loading && !saving) {
        setRefresh(value => value + 1);
      }
    }

    window.addEventListener("focus", refreshOnFocus);

    return () => {
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [loading, saving]);

  if (reportCampaign) {
    return (
      <VoiceCampaignReports
        key={reportCampaign._id}
        campaign={
          campaigns.find(item => item._id === reportCampaign._id)
          ?? reportCampaign
        }
        organizationId={campaignOrganization(reportCampaign)}
        onClose={() => {
          setReportCampaign(null);
          setRefresh(value => value + 1);
        }}
      />
    );
  }

  if (contactCampaign) {
    return (
      <VoiceCampaignContacts
        key={contactCampaign._id}
        campaign={contactCampaign}
        organizationId={campaignOrganization(contactCampaign)}
        canManage={campaignManageable(contactCampaign)}
        onClose={() => {
          setContactCampaign(null);
          setRefresh(value => value + 1);
        }}
      />
    );
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-5">

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        {globalAdmin ? (
          headerActions ? createPortal(
<div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading || saving}
              onClick={() => setRefresh(value => value + 1)}
              className={globalAdmin ? "ss-campaign-refresh" : secondaryButton}
            >
              <RefreshCw size={16} /> Refresh
            </button>

            {canManage && (
              <button
                type="button"
                disabled={saving || formOpen}
                onClick={openCreate}
                className={globalAdmin ? "ss-campaign-create" : primaryButton}
              >
                <Plus size={16} /> Create Campaign
              </button>
            )}
          </div>, headerActions) : null
        ) : (
<div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
              <PhoneCall size={22} className="text-[#00A878]" />
              Voice Campaigns
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              {organizationName
                ? "Manage voice campaigns for " + organizationName
                : "Create and manage your AI voice campaigns."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading || saving}
              onClick={() => setRefresh(value => value + 1)}
              className={globalAdmin ? "ss-campaign-refresh" : secondaryButton}
            >
              <RefreshCw size={16} /> Refresh
            </button>

            {canManage && (
              <button
                type="button"
                disabled={saving || formOpen}
                onClick={openCreate}
                className={globalAdmin ? "ss-campaign-create" : primaryButton}
              >
                <Plus size={16} /> Create Campaign
              </button>
            )}
          </div>
        </div>
        )}

        <div className={`${globalAdmin ? "" : "mt-4"} rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800`}>
          {telephoneSimulationEnabled
            ? "Dry Run and Telephone Simulation do not place real calls. Live Telephone campaigns place real calls and incur charges when enabled."
            : "Dry Run is available. Telephone simulation and live calling are disabled."}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Total campaigns", value: total },
          {
            label: "Drafts on this page",
            value: campaigns.filter(item => item.status === "draft").length,
          },
          {
            label: globalAdmin ? "Active organizations" : "Available voice agents",
            value: globalAdmin
              ? organizations.filter(item => item.status === "active").length
              : agents.length,
          },
        ].map(item => (
          <div
            key={item.label}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <p className="text-sm text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold text-gray-900">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {formOpen && canManage && (
        <Dialog
          open={formOpen}
          onOpenChange={open => {
            if (!saving) setFormOpen(open);
          }}
        >
          <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-3xl">
            <DialogTitle className="text-xl font-semibold">
              {editing ? "Edit Voice Campaign" : "Create Voice Campaign"}
            </DialogTitle>

            <DialogDescription className="sr-only">
              Manage voice campaign settings.
            </DialogDescription>

            {error && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

          <form onSubmit={save} className="flex min-h-0 flex-1 flex-col gap-4">
            <fieldset disabled={saving} className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto px-1">
              {globalAdmin && (
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>Organization</span>
                  <select
                    required
                    disabled={Boolean(editing)}
                    value={formOrganizationId}
                    onChange={e => {
                      setAgents([]);
                      setFormOrganizationId(e.target.value);
                      change("voiceAgent", "");
                    }}
                    className={inputClass}
                  >
                    <option value="">Select organization</option>
                    {organizations
                      .filter(item => item.status === "active")
                      .map(item => (
                        <option key={item._id} value={item._id}>
                          {item.name} ({item.slug})
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <div className="grid gap-4 md:grid-cols-2">

                <label className="space-y-1.5 text-sm font-medium">
                  <span>Campaign name</span>
                  <input
                    required
                    minLength={2}
                    maxLength={150}
                    value={form.name}
                    onChange={e => change("name", e.target.value)}
                    placeholder="e.g. COD Order Confirmation"
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1.5 text-sm font-medium">
                  <span>Voice agent</span>
                  <select
                    required
                    value={form.voiceAgent}
                    disabled={agentsLoading || (globalAdmin && !formOrganizationId)}
                    onChange={e => change("voiceAgent", e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select voice agent</option>
                    {agents.map(agent => (
                      <option key={agent._id} value={agent._id}>
                        {agent.name} — {agent.language}
                        {!agent.isActive ? " (Inactive)" : ""}
                      </option>
                    ))}
                  </select>
                </label>

              </div>

              <label className="block space-y-1.5 text-sm font-medium">
                <span>Execution mode</span>
                <select
                  value={form.executionMode || "dry_run"}
                  disabled={Boolean(editing)}
                  onChange={e => {
                    if (e.target.value === "telephone_live") {
                      setForm(current => ({
                        ...current,
                        executionMode: "telephone_live",
                        maxAttempts: 1,
                        dailyCallLimit: 10,
                        maxCallDurationSeconds: 60,
                      }));
                    } else {
                      change(
                        "executionMode",
                        e.target.value === "telephone_simulation"
                          ? "telephone_simulation"
                          : "dry_run"
                      );
                    }
                  }}
                  className={inputClass}
                >
                  <option value="dry_run">Dry Run</option>
                  <option
                    value="telephone_simulation"
                    disabled={!telephoneSimulationEnabled}
                  >
                    Telephone Simulation
                    {!telephoneSimulationEnabled ? " (Disabled)" : ""}
                  </option>
                  {globalAdmin && (
                    <option
                      value="telephone_live"
                      disabled={!liveCallingEnabled}
                    >
                      Live Telephone Campaign
                      {!liveCallingEnabled ? " (Disabled)" : ""}
                    </option>
                  )}
                </select>
                <p className="text-xs font-normal text-gray-500">
                  {editing
                    ? "Execution mode cannot be changed after creation."
                    : form.executionMode === "telephone_live"
                      ? "Live paid calls to eligible contacts, one at a time. One attempt per recipient per execution, up to 60 seconds."
                    : form.executionMode === "telephone_simulation"
                      ? "Simulate telephone calls, statuses and retries without actual calls."
                      : "Validate campaign recipients without creating telephone calls."}
                </p>
              </label>

              <label className="block space-y-1.5 text-sm font-medium">
                <span>Description</span>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  onChange={e => change("description", e.target.value)}
                  className={inputClass}
                  placeholder="Describe the purpose of this campaign"
                />
              </label>

              <div className="grid gap-4 md:grid-cols-3">

                <label className="space-y-1.5 text-sm font-medium">
                  <span>Planned schedule (IST)</span>
                  <input
                    type="datetime-local"
                    min={nowMs === null ? undefined : localDate(new Date(nowMs + 61000).toISOString())}
                    onInvalid={event => {
                      if (event.currentTarget.validity.rangeUnderflow) {
                        setError("Scheduled time has already passed. Please select a future date and time (IST).");
                      }
                    }}
                    value={localDate(form.scheduledAt)}
                    onChange={e => change(
                      "scheduledAt",
                      e.target.value
                        ? new Date(e.target.value + ":00+05:30").toISOString()
                        : null,
                    )}
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1.5 text-sm font-medium">
                  <span>Calling window start</span>
                  <input
                    type="time"
                    required
                    value={form.callingWindowStart}
                    onChange={e => change("callingWindowStart", e.target.value)}
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1.5 text-sm font-medium">
                  <span>Calling window end</span>
                  <input
                    type="time"
                    required
                    value={form.callingWindowEnd}
                    onChange={e => change("callingWindowEnd", e.target.value)}
                    className={inputClass}
                  />
                </label>

              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {([
                  ["maxAttempts", "Maximum attempts", 1, 3],
                  ["retryIntervalMinutes", "Retry interval (minutes)", 60, 10080],
                  ["maxCallDurationSeconds", "Call duration (seconds)", 30, 300],
                  ["dailyCallLimit", "Daily call limit", 1, 1000],
                ] as const).map(([key, label, min, max]) => (
                  <label key={key} className="space-y-1.5 text-sm font-medium">
                    <span>{label}</span>
                    <input
                      type="number"
                      required
                      min={min}
                      max={max}
                      disabled={form.executionMode === "telephone_live" && key !== "dailyCallLimit"}
                      step={1}
                      value={form[key]}
                      onChange={e => change(key, Number(e.target.value))}
                      className={inputClass}
                    />
                  </label>
                ))}
              </div>

              <p className="text-xs text-gray-500">
                AI provider: Gemini.{" "}
                {form.executionMode === "telephone_live"
                  ? "Plivo live calling. Actual telephone and Gemini charges apply."
                  : form.executionMode === "telephone_simulation"
                  ? "Mock telephony provider. Calling windows, daily limits and retries apply."
                  : "Dry Run mode. No telephone calls are created."}
              </p>
            </fieldset>

            <div className="flex justify-end gap-2 border-t pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setFormOpen(false)}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  saving || agentsLoading || agents.length === 0 ||
                  (globalAdmin && !formOrganizationId)
                }
                className={primaryButton}
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editing ? "Save Changes" : "Create Campaign"}
              </button>
            </div>
          </form>
          </DialogContent>
        </Dialog>
      )}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold text-gray-900">All Voice Campaigns</h2>
          <p className="mt-1 text-xs text-gray-500">
            {total} campaigns
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <Loader2 size={18} className="animate-spin" />
            Loading campaigns...
          </div>
        ) : campaigns.length === 0 ? (
          <div className="p-12 text-center">
            <PhoneCall size={32} className="mx-auto text-gray-300" />
            <h3 className="mt-3 font-semibold text-gray-700">No voice campaigns</h3>
            <p className="mt-1 text-sm text-gray-500">
              Create your first voice campaign to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
                <tr>
                  {[
                    "Campaign",
                    ...(globalAdmin ? ["Organization"] : []),
                    "Voice Agent",
                    "Contacts",
                    "Schedule (IST)",
                    "Status",
                    "Actions",
                  ].map(label => (
                    <th key={label} className="whitespace-nowrap px-5 py-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {campaigns.map(campaign => (
                  <tr key={campaign._id} className="hover:bg-gray-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-gray-900">{campaign.name}</p>
                      <p className="mt-1 text-xs font-medium text-emerald-700">
                        {campaign.executionMode === "telephone_live"
                          ? "Live Telephone Campaign"
                          : campaign.executionMode === "telephone_simulation"
                            ? "Telephone Simulation"
                            : "Dry Run"}
                      </p>
                      <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                        {campaign.description || "No description"}
                      </p>
                    </td>

                    {globalAdmin && (
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-medium text-gray-900">
                          {campaign.organizationName || "Unknown organization"}
                        </p>
                        {campaign.organizationStatus !== "active" && (
                          <p className="text-xs text-gray-500 capitalize">
                            {campaign.organizationStatus || "Unavailable"}
                          </p>
                        )}
                      </td>
                    )}

                    <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                      {agentName(campaign)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <span className="font-semibold text-gray-900">
                        {campaign.totalRecipients ?? 0}
                      </span>

                      {(campaign.totalRecipients ?? 0) === 0 && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          Add contacts first
                        </p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                      {formatDate(campaign.scheduledAt)}
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium capitalize text-gray-700">
                        {campaign.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={saving || formOpen || (globalAdmin && campaign.organizationStatus !== "active")}
                          onClick={() => setContactCampaign(campaign)}
                          className="inline-flex size-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            aria-label={"Manage contacts: " + campaign.name}
                            title="Manage contacts"
                        >
                            <CampaignActionUsers size={17} />
                          </button>

                        <button
                          type="button"
                          disabled={saving || formOpen || (globalAdmin && campaign.organizationStatus !== "active")}
                          onClick={() => setReportCampaign(campaign)}
                          className="inline-flex size-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            aria-label={"View reports: " + campaign.name}
                            title="View reports"
                        >
                            <CampaignActionBarChart3 size={17} />
                          </button>

                        {campaignManageable(campaign) && campaign.status === "running" && (
                          <button
                            type="button"
                            disabled={saving || formOpen || loading}
                            onClick={() => void executeCampaignControl(campaign, "pause")}
                            className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                          >
                            <PauseCampaignIcon size={15} />
                            Pause
                          </button>
                        )}

                        {campaignManageable(campaign) && campaign.status === "paused" && (
                          <button
                            type="button"
                            disabled={saving || formOpen || loading}
                            onClick={() => void executeCampaignControl(campaign, "resume")}
                            className="inline-flex items-center gap-2 rounded-lg bg-[#00A878] px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <ResumeCampaignIcon size={15} />
                            Resume
                          </button>
                        )}

                        {campaignManageable(campaign) && ["running", "paused"].includes(campaign.status) && (
                          <button
                            type="button"
                            disabled={saving || formOpen || loading}
                            onClick={() => void executeCampaignControl(campaign, "cancel")}
                            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            <CancelCampaignIcon size={15} />
                            Cancel
                          </button>
                        )}

                        {campaignManageable(campaign) &&
                          ["completed", "failed", "cancelled"].includes(campaign.status) && (
                          <button
                            type="button"
                            disabled={
                              saving || formOpen || loading ||
                              (campaign.totalRecipients ?? 0) === 0 ||
                              (campaign.executionMode === "telephone_simulation" &&
                                !telephoneSimulationEnabled)
                            }
                            title={(campaign.totalRecipients ?? 0) === 0 ? "Add contacts before execution" : "Retrigger campaign"}
                            onClick={() => void retriggerCampaign(campaign)}
                            className="inline-flex size-9 items-center justify-center rounded-lg bg-[#00A878] text-white hover:bg-emerald-700 disabled:opacity-50"
                            aria-label={"Retrigger campaign: " + campaign.name}
                          >
                            <CampaignActionRefreshCw size={17} />
                          </button>
                        )}

                        {campaignManageable(campaign) && campaign.status === "draft" && (
                          <button
                            type="button"
                            disabled={
                              saving || formOpen || loading ||
                              (campaign.totalRecipients ?? 0) === 0 ||
                              (campaign.executionMode === "telephone_simulation" &&
                                !telephoneSimulationEnabled) ||
                              (campaign.executionMode === "telephone_live" &&
                                !liveCallingEnabled)
                            }
                            title={(campaign.totalRecipients ?? 0) === 0 ? "Add contacts before execution" : undefined}
                            onClick={() => void scheduleCampaign(campaign)}
                            className={secondaryButton}
                          >
                            <CalendarClock size={15} />
                            Schedule
                          </button>
                        )}

                        {campaignManageable(campaign) && campaign.status === "scheduled" && (
                          <button
                            type="button"
                            disabled={saving || formOpen || loading}
                            onClick={() => void cancelSchedule(campaign)}
                            className={secondaryButton}
                          >
                            <CalendarX size={15} />
                            Cancel Schedule
                          </button>
                        )}

                        {campaignManageable(campaign) && campaign.status === "draft" && (
                          <button
                            type="button"
                            disabled={
                              saving || formOpen || loading ||
                              (campaign.totalRecipients ?? 0) === 0 ||
                              (campaign.executionMode === "telephone_simulation" &&
                                !telephoneSimulationEnabled) ||
                              (campaign.executionMode === "telephone_live" &&
                                !liveCallingEnabled)
                            }
                            title={(campaign.totalRecipients ?? 0) === 0 ? "Add contacts before execution" : "Trigger campaign"}
                            onClick={() => void startCampaign(campaign)}
                            className="inline-flex size-9 items-center justify-center rounded-lg bg-[#00A878] text-white hover:bg-emerald-700 disabled:opacity-50"
                            aria-label={"Trigger campaign: " + campaign.name}
                          >
                            <CampaignActionPlay size={17} />
                          </button>
                        )}

                        {campaignManageable(campaign) &&
                          ["draft", "completed", "failed", "cancelled"].includes(campaign.status) && (
                          <>
                            <button
                              type="button"
                              disabled={saving || formOpen}
                              onClick={() => openEdit(campaign)}
                              className={secondaryButton}
                              aria-label={"Edit " + campaign.name}
                            >
                              <Pencil size={15} />
                            </button>

                            {campaign.status === "draft" && (
                            <button
                              type="button"
                              disabled={saving || formOpen}
                              onClick={() => void remove(campaign)}
                              className={secondaryButton}
                              aria-label={"Delete " + campaign.name}
                            >
                              <Trash2 size={15} className="text-red-500" />
                            </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t px-5 py-3">
          <p className="text-xs text-gray-500">
            Page {page} of {pageCount}
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading || saving || formOpen}
              onClick={() => setPage(value => value - 1)}
              className={secondaryButton}
            >
              <ChevronLeft size={16} /> Previous
            </button>

            <button
              type="button"
              disabled={page >= pageCount || loading || saving || formOpen}
              onClick={() => setPage(value => value + 1)}
              className={secondaryButton}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
