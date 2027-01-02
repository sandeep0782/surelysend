"use client";
import EmailEngagementPanel from "@/components/email/email-engagement-panel";
import { useWorkspaceUser } from "@/components/organization/workspace-context";
import CampaignPagination from "@/components/admin/campaign-pagination";

import {
  CampaignAudienceTabs,
  CampaignAudiencePicker,
  type CampaignAudienceMode,
} from "@/components/contacts/campaign-audience-picker";

import { buildLibraryPreview } from "@/components/email/email-library-preview";

import {
  EmailConfigurationPanel,
  editableEmailHtml,
  emailConfigInput,
} from "@/components/email/email-configuration-panel";

import { useRef as useEmailRunRef } from "react";
import {
  Play as EmailTriggerIcon,
  RotateCw as EmailRetriggerIcon,
  BarChart3 as EmailReportsIcon,
  CalendarClock as EmailScheduleIcon,
  XCircle as EmailCancelScheduleIcon,
} from "lucide-react";

import type {
  EmailCampaignRun,
  EmailRunRecipient,
  EmailTemplate,
  EmailConfiguration,
} from "@/lib/email-campaign-api";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  Plus, Pencil, Users, RefreshCw, Trash2,
  Ellipsis, ChevronDown,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import { organizationApi, type Organization } from "@/lib/organization-api";

import {
  emailRequest,
  emailMutation,
  type EmailCampaign,
  type EmailCampaignInput,
  type EmailContact,
  type EmailContactSource,
  type PageData,
} from "@/lib/email-campaign-api";

const input = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-gray-100";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50";
const secondary = "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

const emptyCampaign: EmailCampaignInput = {
  name: "",
  description: "",
  subject: "",
  html: "",
  text: "",
  dailySendLimit: 100,
};

const editable = ["draft", "completed", "failed", "cancelled"];

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char] || char));
}

function Pager(props: { page: number; total: number; size: number; onChange: (page: number) => void; }) {
  return <CampaignPagination {...props} />;
}

type ManagedEmailCampaign = EmailCampaign & {
  organizationId: string;
  organizationName: string;
};

function subscribeTabQuery(listener: () => void) { window.addEventListener("popstate", listener); return () => window.removeEventListener("popstate", listener); }
const readTabQuery = () => new URLSearchParams(window.location.search).get("tab");
const serverTabQuery = () => null;

export default function PageClient() {
  const tenant = useWorkspaceUser();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [tenant];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    if (tenant) { setOrganizations([tenant.organization]); setLoading(false); }
  }
  useEffect(() => {
    let cancelled = false;

    if (tenant) {   return; }
    organizationApi.list()
      .then(items => {
        if (!cancelled) setOrganizations(items);
      })
      .catch(err => {
        if (!cancelled) setError(errorText(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [tenant]);

  return (
    <div className="space-y-6">

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

      <Workspace
        organizations={organizations.filter(
          item => item.status === "active"
        )}
        organizationsLoading={loading}
      />
    </div>
  );
}

function Workspace({
  organizations,
  organizationsLoading,
}: {
  organizations: Organization[];
  organizationsLoading: boolean;
}) {
  const tenant = useWorkspaceUser();
  const canWrite = !tenant || tenant.role !== "viewer";
  const [organizationId, setOrganizationId] = useState("");
  const [assetOrganizationId, setAssetOrganizationId] = useState("");

  const assetScope = assetOrganizationId ||
    (organizations.length === 1 ? organizations[0]._id : "");
  const [tab, setTab] = useState<"campaigns" | "contacts" | "templates" | "suppression" | "inbox" | "engagement">("campaigns");
  const requestedTab = useSyncExternalStore(subscribeTabQuery, readTabQuery, serverTabQuery);
  const tabRequest = Boolean(tenant && canWrite && requestedTab === "contacts");
  const [previousTabRequest, setPreviousTabRequest] = useState(false);
  if (tabRequest !== previousTabRequest) {
    setPreviousTabRequest(tabRequest);
    if (tabRequest) setTab("contacts");
  }
  const [data, setData] = useState<(PageData & { campaigns: ManagedEmailCampaign[] }) | null>(null);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<EmailCampaignInput>(emptyCampaign);

  const [configuration, setConfiguration] =
    useState<EmailConfiguration | null>(null);

  const [configurationLoading, setConfigurationLoading] = useState(false);
  const [configurationError, setConfigurationError] = useState("");

  const [selectedTemplate, setSelectedTemplate] =
    useState<EmailTemplate | null>(null);

  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateError, setTemplateError] = useState("");

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [organizationId, formOpen];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    if (formOpen && Boolean(organizationId)) {
    setConfiguration(null);
    setConfigurationLoading(true);
    setConfigurationError("");
    }
  }
  useEffect(() => {
    if (!formOpen || !organizationId) return;

    const controller = new AbortController();

    emailRequest<EmailConfiguration>(
      organizationId,
      "/configuration",
      { signal: controller.signal }
    ).then(result => {
      if (!controller.signal.aborted) setConfiguration(result);
    }).catch(err => {
      if (!controller.signal.aborted) {
        setConfigurationError(errorText(err));
      }
    }).finally(() => {
      if (!controller.signal.aborted) setConfigurationLoading(false);
    });

    return () => controller.abort();
  }, [organizationId, formOpen]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs4 = [formOpen, organizationId, form.template];
  const [previousResetInputs4, setPreviousResetInputs4] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs4 === null || resetInputs4.some((value, index) => !Object.is(value, previousResetInputs4[index]))) {
    setPreviousResetInputs4(resetInputs4);
    setSelectedTemplate(null); setTemplateLoading(Boolean(formOpen && organizationId && form.template)); setTemplateError("");
  }
  useEffect(() => {
    const templateId = form.template;

    if (!formOpen || !organizationId || !templateId) {

      return;
    }

    const controller = new AbortController();

    emailRequest<EmailTemplate>(
      organizationId,
      "/templates/" + templateId,
      { signal: controller.signal }
    ).then(template => {
      if (controller.signal.aborted) return;

      if (!template.isActive) {
        throw new Error("The selected template is inactive.");
      }

      setSelectedTemplate(template);

      setForm(current =>
        current.template === templateId
          ? {
            ...current,
            subject: template.subject,
            html: editableEmailHtml(
              template.html || "",
              template.text || ""
            ),
            text: template.text || "",
          }
          : current
      );
    }).catch(err => {
      if (!controller.signal.aborted) {
        setTemplateError(errorText(err));
      }
    }).finally(() => {
      if (!controller.signal.aborted) {
        setTemplateLoading(false);
      }
    });

    return () => controller.abort();
  }, [formOpen, organizationId, form.template]);

  function applyTemplate(id: string) {
    if ((form.template || "") === id) return;

    setSelectedTemplate(null);
    setTemplateError("");
    setTemplateLoading(Boolean(id));
    setError("");

    setForm(current => ({
      ...current,
      template: id || null,
      subject: "",
      html: "",
      text: "",
    }));
  }

  const [recipientCampaign, setRecipientCampaign] = useState<ManagedEmailCampaign | null>(null);

  const [reportCampaign, setReportCampaign] =
    useState<ManagedEmailCampaign | null>(null);

  const [scheduleTarget, setScheduleTarget] =
    useState<ManagedEmailCampaign | null>(null);

  const [scheduleValue, setScheduleValue] = useState("");
  const [scheduleError, setScheduleError] = useState("");

  function openSchedule(campaign: ManagedEmailCampaign) {
    setScheduleValue(nextEmailScheduleMinute());
    setScheduleError("");
    setScheduleTarget(campaign);
  }

  async function saveSchedule(event: FormEvent) {
    event.preventDefault();

    if (!scheduleTarget || saving) return;

    const date = new Date(scheduleValue + ":00+05:30");

    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
      setScheduleError(
        "Scheduled time has already passed. Please select a future date and time (IST)."
      );
      return;
    }

    setSaving(true);
    setScheduleError("");
    setNotice("");

    try {
      await emailRequest(
        scheduleTarget.organizationId,
        "/campaigns/" + scheduleTarget._id + "/schedule",
        emailMutation("POST", {
          confirmed: true,
          mode: scheduleTarget.executionMode,
          scheduledAt: date.toISOString(),
        })
      );

      setScheduleTarget(null);
      setNotice("Email campaign scheduled for " + formatEmailSchedule(date.toISOString()));
      setVersion(value => value + 1);
    } catch (err) {
      setScheduleError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function cancelSchedule(campaign: ManagedEmailCampaign) {
    if (saving || !window.confirm("Cancel this scheduled campaign?")) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await emailRequest(
        campaign.organizationId,
        "/campaigns/" + campaign._id + "/cancel-schedule",
        emailMutation("POST", { confirmed: true })
      );

      setNotice("Scheduled execution cancelled.");
      setVersion(value => value + 1);
    } catch (err) {
      setError(errorText(err));
      setVersion(value => value + 1);
    } finally {
      setSaving(false);
    }
  }

  const executionRequests =
    useEmailRunRef<Record<string, string>>({});

  const executionBusy = useEmailRunRef(false);

  async function triggerCampaign(campaign: ManagedEmailCampaign) {
    if (
      saving ||
      executionBusy.current ||
      !editable.includes(campaign.status) ||
      !campaign.totalRecipients
    ) return;

    if (!window.confirm(
      `Execute "${campaign.name}" for ${campaign.totalRecipients} recipients? ${
        campaign.executionMode === "live"
          ? "Actual emails will be sent to eligible recipients."
          : "No actual emails will be sent."
      }`
    )) return;

    executionBusy.current = true;
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const requestId =
        executionRequests.current[campaign._id] ||
        crypto.randomUUID();

      executionRequests.current[campaign._id] = requestId;

      const run = await emailRequest<EmailCampaignRun>(
        campaign.organizationId,
        "/campaigns/" + campaign._id + "/trigger",
        emailMutation("POST", {
          confirmed: true,
          mode: campaign.executionMode,
          requestId,
        })
      );

      delete executionRequests.current[campaign._id];

      setNotice(
        campaign.executionMode === "live"
          ? `Live email run #${run.runNumber} queued.`
          : `Run #${run.runNumber} completed: ${run.simulatedCount || 0} simulated, ${run.skippedCount || 0} skipped. No emails sent.`
      );

      setVersion(value => value + 1);
      setReportCampaign(campaign);
    } catch (err) {
      setError(errorText(err));
    } finally {
      executionBusy.current = false;
      setSaving(false);
    }
  }

  // Reset view state before committing a render for changed request inputs.
  const resetInputs5 = [page, version, tenant];
  const [previousResetInputs5, setPreviousResetInputs5] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs5 === null || resetInputs5.some((value, index) => !Object.is(value, previousResetInputs5[index]))) {
    setPreviousResetInputs5(resetInputs5);
    setLoading(true);
  }
  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/proxy/email-campaigns/admin/" + (tenant ? tenant.organization._id + "/" : "") + "campaigns?page=" + page, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    }).then(async response => {
      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.message || "Unable to load email campaigns."
        );
      }

      return result.data as PageData & {
        campaigns: ManagedEmailCampaign[];
      };
    }).then(result => {
      if (!controller.signal.aborted) setData(tenant ? {
        ...result, campaigns: result.campaigns.map(campaign => ({ ...campaign,
          organizationId: tenant.organization._id, organizationName: tenant.organization.name }))
      } : result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(errorText(err));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [page, version, tenant]);

  useEffect(() => {
    if (!data?.campaigns.some(item => ["scheduled", "queued", "running"].includes(item.status))) return;

    const timer = setInterval(() => {
      setVersion(value => value + 1);
    }, 10000);

    return () => clearInterval(timer);
  }, [data]);

  function openCreate() {
    setOrganizationId(
      organizations.length === 1 ? organizations[0]._id : ""
    );
    setConfiguration(null);
    setConfigurationError("");
    setEditing(null);
    setForm({ ...emptyCampaign, executionMode: "dry_run" });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  async function openEdit(campaign: ManagedEmailCampaign) {
    setOrganizationId(campaign.organizationId);
    setConfiguration(null);
    setError("");
    setSaving(true);

    try {
      const item = await emailRequest<EmailCampaign>(
        campaign.organizationId, "/campaigns/" + campaign._id
      );

      setForm({
        executionMode: item.executionMode || "dry_run",
        name: item.name,
        description: item.description || "",
        subject: item.subject,
        sender: item.sender || null,
        template: item.template || null,
        html: editableEmailHtml(item.html, item.text || ""),
        text: item.text || "",
        dailySendLimit: item.dailySendLimit,
      });

      setEditing(item._id);
      setFormOpen(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function controlCampaign(
    campaign: ManagedEmailCampaign,
    action: "pause" | "resume" | "cancel"
  ) {
    if (saving) return;

    if (!window.confirm(
      action.toUpperCase() + ' campaign "' + campaign.name + '"?' +
      (action === "resume"
        ? " Actual email delivery will resume."
        : " Emails already submitted cannot be recalled.")
    )) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await emailRequest(
        campaign.organizationId,
        "/campaigns/" + campaign._id + "/control",
        emailMutation("POST", {
          confirmed: true,
          action,
        })
      );

      setNotice(
        action === "pause" ? "Campaign paused." :
        action === "resume" ? "Campaign resumed." :
        "Campaign cancelled."
      );

      setVersion(value => value + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();

    if (saving || templateLoading) return;

    if (form.template && (
      templateError ||
      selectedTemplate?._id !== form.template
    )) {
      setError("Select an active email template and wait for it to load.");
      return;
    }

    if (!form.subject.trim()) {
      setError("Enter an email subject.");
      return;
    }

    if (form.executionMode === "live" && !form.sender) {
      setError("Select a verified email sender for live delivery.");
      return;
    }

    if (!form.html.trim() && !form.text.trim()) {
      setError("Enter email content.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      if (!organizationId ||
          !organizations.some(item => item._id === organizationId)) {
        throw new Error("Please select an active organization.");
      }

      const payload = {
        ...form,
        executionMode: form.executionMode || "dry_run",
        html: form.html.trim() || "<p>" +
          escapeHtml(form.text).replace(/\n/g, "<br>") + "</p>",
      };

      await emailRequest(
        organizationId,
        editing ? "/campaigns/" + editing : "/campaigns",
        emailMutation(editing ? "PATCH" : "POST", payload)
      );

      setFormOpen(false);
      setNotice(editing ? "Campaign updated." : "Campaign created.");
      setVersion(value => value + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            Email Campaigns
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage email campaigns, message templates and monitor delivery.
          </p>
        </div>

        {tab === "campaigns" && (
          <div className="flex flex-wrap items-center gap-2">
            <button className="ss-campaign-refresh" onClick={() => setVersion(v => v + 1)}><RefreshCw size={16} /> Refresh</button>
              <button className="ss-campaign-create" disabled={!canWrite || saving} onClick={openCreate}><Plus size={16} /> Create Campaign</button>
          </div>
        )}
      </div>

      <div className="ss-campaign-toolbar flex flex-wrap items-center justify-between gap-1 border-b border-gray-200">

        <div className="flex flex-wrap items-center gap-1">
          {([
            ["campaigns", "Campaigns"],
            ["templates", "Templates"],
            ["inbox", "Inbox"],
            ["engagement", "Tracking Settings"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={"border-b-2 px-4 py-3 text-sm font-medium transition-colors " +
                (tab === id
                  ? "border-[#00A878] text-[#00A878]"
                  : "border-transparent text-gray-500 hover:text-gray-800")}
            >
              {label}
            </button>
          ))}
        </div>

        <details
          className="relative"
          onKeyDown={event => {
            if (event.key === "Escape") {
              event.currentTarget.removeAttribute("open");
            }
          }}
        >
          <summary
            className={
              "flex cursor-pointer list-none items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors [&::-webkit-details-marker]:hidden " +
              (tab === "contacts" || tab === "suppression"
                ? "border-[#00A878] text-[#00A878]"
                : "border-transparent text-gray-500 hover:text-gray-900")
            }
          >
            <Ellipsis size={16} />
            {tab === "contacts"
              ? "Email Contacts"
              : tab === "suppression"
                ? "Suppressed Emails"
                : "More"}
            <ChevronDown size={13} />
          </summary>

          <div className="absolute right-0 z-30 mt-2 min-w-[210px] rounded-xl border bg-white p-1 shadow-lg">
            {([
              ["contacts", "Email Contacts"],
              ["suppression", "Suppressed Emails"],
            ] as const).filter(() => canWrite).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={tab === id}
                className={
                  "block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-gray-50 " +
                  (tab === id
                    ? "bg-emerald-50 font-medium text-emerald-700"
                    : "text-gray-700")
                }
                onClick={event => {
                  setTab(id);
                  event.currentTarget
                    .closest("details")
                    ?.removeAttribute("open");
                }}
              >
                {label}
              </button>
            ))}

            <a
              href={tenant ? "/dashboard/settings" : "/admin/settings"}
              className="block rounded-lg border-t px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              Sending Settings
            </a>
          </div>
        </details>
      </div>

      {!tenant && tab !== "campaigns" && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {organizations.length === 1 && !organizationsLoading ? (
            <div className="flex items-center gap-2">
              <span className="text-gray-500">Organization:</span>
              <span className="font-medium text-gray-800">
                {organizations[0].name}
              </span>
            </div>
          ) : (
            <label className="flex flex-wrap items-center gap-3">
              <span className="font-medium text-gray-600">Organization</span>
              <select
                className={input + " min-w-[200px] max-w-sm"}
                value={assetScope}
                disabled={organizationsLoading}
                onChange={e => setAssetOrganizationId(e.target.value)}
              >
                <option value="">Select organization</option>
                {organizations.map(item => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {tab !== "campaigns" && !assetScope ? (
        <div className="rounded-xl border bg-white p-8 text-center text-sm text-gray-500">
          Select an organization to manage this section.
        </div>
      ) : tab === "inbox" || tab === "engagement" ? (
        <EmailEngagementPanel key={assetScope + ":" + tab} organizationId={assetScope} canWrite={canWrite} canConfigure={!tenant || tenant.role === "organization-admin"} settingsMode={tab === "engagement"} />
      ) : tab === "contacts" ? (
        <ContactPanel key={assetScope} organizationId={assetScope} />
      ) : tab === "suppression" ? (
        <EmailSuppressionPanel key={assetScope} organizationId={assetScope} />
      ) : tab === "templates" ? (
        <EmailConfigurationPanel
          key={tab + ":" + assetScope}
          organizationId={assetScope}
          kind={tab}
        />
      ) : (
        <>

          {error && !formOpen && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

          <div className="ss-campaign-table-frame overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="overflow-x-auto">
              <table className="ss-campaign-table w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    {["Organization", "Campaign", "Subject", "Recipients", "Daily limit", "Scheduled (IST)", "Mode", "Status", "Actions"].map(label =>
                      <th key={label} className="whitespace-nowrap px-4 py-3">{label}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data?.campaigns.map(campaign => (
                    <tr key={campaign._id}>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                        {campaign.organizationName}
                      </td>
                      <td className="px-4 py-3 font-medium">{campaign.name}</td>
                      <td className="px-4 py-3">{campaign.subject}</td>
                      <td className="px-4 py-3">{campaign.totalRecipients || 0}</td>
                      <td className="px-4 py-3">{campaign.dailySendLimit}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {campaign.scheduledAt
                          ? formatEmailSchedule(campaign.scheduledAt)
                          : "—"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span className={
                          campaign.executionMode === "live"
                            ? "rounded-md bg-emerald-50 px-2 py-1 text-xs text-emerald-700"
                            : "rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600"
                        }>
                          {campaign.executionMode === "live" ? "Live Email" : "Dry Run"}
                        </span>
                      </td>
                      <td className="px-4 py-3 capitalize">
                        {campaign.status}
                        {campaign.scheduleError && (
                          <p className="mt-1 text-xs normal-case text-red-600">
                            {campaign.scheduleError}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button className={secondary}
                            title="Manage recipients" aria-label="Manage recipients"
                            disabled={!canWrite || saving || !editable.includes(campaign.status)}
                            onClick={() => setRecipientCampaign(campaign)}>
                            <Users size={16} />
                          </button>
                          <button className={secondary}
                            title="Edit campaign" aria-label="Edit campaign"
                            disabled={!canWrite || saving || !editable.includes(campaign.status)}
                            onClick={() => void openEdit(campaign)}>
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className={secondary}
                            title={campaign.status === "draft" ? "Trigger campaign" : "Retrigger campaign"}
                            aria-label={campaign.status === "draft" ? "Trigger campaign" : "Retrigger campaign"}
                            disabled={
                              !canWrite || saving ||
                              !editable.includes(campaign.status) ||
                              !campaign.totalRecipients
                            }
                            onClick={() => void triggerCampaign(campaign)}
                          >
                            {campaign.status === "draft"
                              ? <EmailTriggerIcon size={16} />
                              : <EmailRetriggerIcon size={16} />}
                          </button>

                          <button
                            type="button"
                            className={secondary}
                            title="Execution reports"
                            aria-label="Execution reports"
                            onClick={() => setReportCampaign(campaign)}
                          >
                            <EmailReportsIcon size={16} />
                          </button>

                          {campaign.executionMode === "live" &&
                            ["queued", "running", "paused"].includes(campaign.status) && (
                              <>
                                <button
                                  type="button"
                                  className={secondary}
                                  disabled={!canWrite || saving}
                                  onClick={() => void controlCampaign(
                                    campaign,
                                    campaign.status === "paused" ? "resume" : "pause"
                                  )}
                                >
                                  {campaign.status === "paused" ? "Resume" : "Pause"}
                                </button>

                                <button
                                  type="button"
                                  className={secondary + " text-red-600"}
                                  disabled={!canWrite || saving}
                                  onClick={() => void controlCampaign(campaign, "cancel")}
                                >
                                  Cancel
                                </button>
                              </>
                          )}

                          {campaign.status === "scheduled" ? (
                            <button
                              type="button"
                              className={secondary}
                              title="Cancel schedule"
                              aria-label="Cancel schedule"
                              disabled={!canWrite || saving}
                              onClick={() => void cancelSchedule(campaign)}
                            >
                              <EmailCancelScheduleIcon size={16} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={secondary}
                              title="Schedule campaign"
                              aria-label="Schedule campaign"
                              disabled={
                                !canWrite || saving ||
                                !editable.includes(campaign.status) ||
                                !campaign.totalRecipients
                              }
                              onClick={() => openSchedule(campaign)}
                            >
                              <EmailScheduleIcon size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(loading || !data?.campaigns.length) &&
              <p className="p-10 text-center text-sm text-gray-500">
                {loading ? "Loading campaigns..." : "No email campaigns yet."}
              </p>}
          </div>
          <CampaignPagination page={page} total={data?.total || 0} size={data?.pageSize || 25} loading={loading} onChange={setPage} />
        </>
      )}

      <Dialog open={Boolean(scheduleTarget)} onOpenChange={open => {
        if (!open && !saving) setScheduleTarget(null);
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Schedule Email Campaign</DialogTitle>

          <DialogDescription>
            {scheduleTarget?.name} — {scheduleTarget?.totalRecipients || 0} recipients.
            {scheduleTarget?.executionMode === "live"
              ? "Live Email: actual emails will be sent at the scheduled time."
              : "Dry Run: no actual emails will be sent."}
          </DialogDescription>

          {scheduleError && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {scheduleError}
            </p>
          )}

          <form onSubmit={saveSchedule} className="space-y-4">
            <label className="block space-y-1.5 text-sm font-medium">
              <span>Scheduled date and time (IST)</span>

              <input
                type="datetime-local"
                required
                disabled={saving}
                min={nextEmailScheduleMinute()}
                value={scheduleValue}
                className={emailConfigInput}
                onChange={event => {
                  setScheduleValue(event.target.value);
                  setScheduleError("");
                }}
              />
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={secondary}
                disabled={saving}
                onClick={() => setScheduleTarget(null)}
              >
                Cancel
              </button>

              <button type="submit" className={primary} disabled={saving}>
                {saving ? "Scheduling..." : "Confirm Schedule"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {reportCampaign && (
        <EmailExecutionReports
          organizationId={reportCampaign.organizationId}
          campaign={reportCampaign}
          onClose={() => setReportCampaign(null)}
        />
      )}

      <Dialog open={formOpen} onOpenChange={open => {
        if (!saving) setFormOpen(open);
      }}>
        <DialogContent className="flex h-[90dvh] max-h-[760px] min-h-0 flex-col gap-3 overflow-hidden sm:max-w-3xl">

          <DialogTitle className="shrink-0">
            {editing ? "Edit Email Campaign" : "Create Email Campaign"}
          </DialogTitle>

          <DialogDescription className="shrink-0">
            Configure your campaign before adding recipients.
          </DialogDescription>

          <form
            onSubmit={save}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <fieldset
              disabled={saving}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto px-1 pb-4"
            >

              {organizations.length === 1 &&
                !organizationsLoading ? (
                  <p className="text-sm text-gray-500">
                    Organization:{" "}
                    <span className="font-medium text-gray-900">
                      {organizations[0].name}
                    </span>
                  </p>
                ) : (
                  <label className="block space-y-1 text-sm font-medium">
                    <span className="block">Organization</span>
                    <select
                      className={input}
                      value={organizationId}
                      disabled={
                        Boolean(editing) ||
                        organizationsLoading
                      }
                      onChange={e => {
                        setOrganizationId(e.target.value);
                        setConfiguration(null);
                        setConfigurationError("");
                        setSelectedTemplate(null);
                        setTemplateError("");

                        setForm(current => ({
                          ...current,
                          sender: null,
                          template: null,
                          subject: "",
                          html: "",
                          text: "",
                        }));
                      }}
                    >
                      <option value="">Select organization</option>
                      {organizations.map(item => (
                        <option key={item._id} value={item._id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

              <div className="grid items-start gap-3 md:grid-cols-2">
                <label className="block min-w-0 space-y-1 text-sm font-medium">
                  <span className="block">Campaign name</span>
                  <input
                    className={input}
                    required
                    placeholder="e.g. New Arrivals"
                    value={form.name}
                    onChange={e => setForm(current => ({
                      ...current,
                      name: e.target.value,
                    }))}
                  />
                </label>

                <label className="block min-w-0 space-y-1 text-sm font-medium">
                  <span className="block">Email template</span>
                  <select
                    className={input}
                    disabled={!organizationId || configurationLoading}
                    value={form.template || ""}
                    onChange={e => applyTemplate(e.target.value)}
                  >
                    <option value="">Write a custom message</option>

                    {form.template &&
                      !configuration?.templates.some(
                        item => item._id === form.template
                      ) && (
                        <option value={form.template}>
                          Current template
                        </option>
                      )}

                    {configuration?.templates.map(template => (
                      <option
                        key={template._id}
                        value={template._id}
                        disabled={!template.isActive}
                      >
                        {template.name}
                        {template.isActive ? "" : " (Inactive)"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {configurationLoading && (
                <p role="status" className="text-xs text-gray-500">
                  Loading email configuration...
                </p>
              )}

              {configurationError && (
                <p role="alert" className="text-sm text-red-700">
                  {configurationError}
                </p>
              )}

              {templateLoading && (
                <p role="status" className="rounded-lg bg-gray-50 p-3 text-sm text-gray-500">
                  Loading selected template...
                </p>
              )}

              {templateError && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {templateError}
                </p>
              )}

              <label className="block space-y-1 text-sm font-medium">
                <span className="block">Email subject</span>
                <input
                  required={!form.template}
                  readOnly={Boolean(form.template)}
                  className={
                    input + (form.template
                      ? " bg-gray-50 text-gray-700"
                      : "")
                  }
                  value={form.subject}
                  placeholder={
                    templateLoading
                      ? "Loading subject..."
                      : "Enter email subject"
                  }
                  onChange={e => setForm(current => ({
                    ...current,
                    subject: e.target.value,
                  }))}
                />
              </label>

              {form.template ? (
                selectedTemplate &&
                selectedTemplate._id === form.template && (
                  <details
                    key={selectedTemplate._id}
                    className="rounded-lg border bg-white"
                  >
                    <summary className="cursor-pointer px-3 py-3 text-sm font-medium text-emerald-700">
                      Preview selected template
                    </summary>

                    <div className="border-t bg-gray-50 p-2">
                      <iframe
                        title="Selected email template preview"
                        sandbox=""
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        tabIndex={-1}
                        srcDoc={
                          selectedTemplate.designBlocks?.length
                            ? buildLibraryPreview(
                                selectedTemplate.designBlocks,
                                organizations.find(
                                  item => item._id === organizationId
                                )?.name || "YOUR BRAND"
                              )
                            : form.html ||
                              "<p>" +
                              escapeHtml(form.text).replace(/\n/g, "<br>") +
                              "</p>"
                        }
                        className="mx-auto block h-[340px] w-full max-w-[600px] rounded border bg-white"
                      />

                      {selectedTemplate.designBlocks?.some(
                        block => block.type === "dynamic_collection"
                      ) && (
                        <p className="mt-2 text-xs text-gray-500">
                          Product images illustrate the layout.
                          Actual collection products are resolved
                          during campaign execution.
                        </p>
                      )}
                    </div>
                  </details>
                )
              ) : (
                <label className="block space-y-1 text-sm font-medium">
                  <span className="block">Email message</span>
                  <textarea
                    rows={5}
                    className={input}
                    value={form.text}
                    placeholder="Write your email message"
                    onChange={e => setForm(current => ({
                      ...current,
                      text: e.target.value,
                    }))}
                  />
                </label>
              )}

              <section className="space-y-3 border-t pt-3">
                <h3 className="text-sm font-semibold">
                  Delivery mode
                </h3>

                <div className="grid grid-cols-2 gap-2">
                  {([
                    ["dry_run", "Test Mode", "No emails sent"],
                    ["live", "Live Email", "Actual delivery"],
                  ] as const).map(([mode, label, description]) => {
                    const selected =
                      (form.executionMode || "dry_run") === mode;

                    return (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          const verified =
                            configuration?.senders.filter(sender =>
                              sender.verificationStatus === "verified" &&
                              "enabled" in sender &&
                              sender.enabled === true
                            ) || [];

                          setForm(current => ({
                            ...current,
                            executionMode: mode,
                            sender: mode === "live" &&
                              !current.sender &&
                              verified.length === 1
                                ? verified[0]._id
                                : current.sender,
                          }));
                        }}
                        className={
                          "rounded-lg border p-3 text-left " +
                          (selected
                            ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                            : "bg-white hover:bg-gray-50")
                        }
                      >
                        <span className="block text-sm font-semibold">
                          {label}
                        </span>
                        <span className="mt-1 block text-xs opacity-75">
                          {description}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {form.executionMode === "live" && (
                  <div className="space-y-2">
                    <label className="block space-y-1 text-sm font-medium">
                      <span className="block">Sending account</span>
                      <select
                        required
                        className={input}
                        disabled={configurationLoading}
                        value={form.sender || ""}
                        onChange={e => setForm(current => ({
                          ...current,
                          sender: e.target.value || null,
                        }))}
                      >
                        <option value="">Select verified sender</option>

                        {form.sender &&
                          !configuration?.senders.some(
                            item => item._id === form.sender
                          ) && (
                            <option value={form.sender}>
                              Current sender
                            </option>
                          )}

                        {configuration?.senders.map(sender => (
                          <option
                            key={sender._id}
                            value={sender._id}
                            disabled={
                              sender.verificationStatus !== "verified" ||
                              ("enabled" in sender && sender.enabled === false)
                            }
                          >
                            {sender.name} — {sender.fromEmail}
                            {sender.verificationStatus !== "verified"
                              ? " (Unverified)" : ""}
                          </option>
                        ))}
                      </select>
                    </label>

                    <p className="text-xs text-amber-700">
                      Live execution sends actual emails.
                      Verified SMTP and live sending must be enabled.
                    </p>
                  </div>
                )}
              </section>

              <details className="rounded-lg border bg-gray-50">
                <summary className="cursor-pointer px-3 py-3 text-sm font-medium">
                  Advanced Settings
                </summary>

                <div className="space-y-3 border-t bg-white p-3">
                  <label className="block space-y-1 text-sm font-medium">
                    <span className="block">Description (optional)</span>
                    <input
                      className={input}
                      value={form.description}
                      onChange={e => setForm(current => ({
                        ...current,
                        description: e.target.value,
                      }))}
                    />
                  </label>

                  <label className="block space-y-1 text-sm font-medium">
                    <span className="block">Daily sending limit</span>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      required
                      className={input}
                      value={form.dailySendLimit}
                      onInvalid={e =>
                        e.currentTarget
                          .closest("details")
                          ?.setAttribute("open", "")
                      }
                      onChange={e => setForm(current => ({
                        ...current,
                        dailySendLimit: Number(e.target.value),
                      }))}
                    />
                  </label>

                  {!form.template && (
                    <label className="block space-y-1 text-sm font-medium">
                      <span className="block">Custom HTML (optional)</span>
                      <textarea
                        rows={5}
                        className={input + " font-mono"}
                        value={form.html}
                        onChange={e => setForm(current => ({
                          ...current,
                          html: e.target.value,
                        }))}
                      />
                    </label>
                  )}
                </div>
              </details>
            </fieldset>

            <div className="shrink-0 space-y-2 border-t bg-white pt-3">

              {error && (
                <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-gray-500">
                  Saving does not send emails.
                </p>

                <div className="ml-auto flex gap-2">
                  <button
                    type="button"
                    className={secondary}
                    disabled={saving}
                    onClick={() => setFormOpen(false)}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className={primary}
                    disabled={
                      saving ||
                      templateLoading ||
                      Boolean(form.template && (
                        templateError ||
                        selectedTemplate?._id !== form.template
                      ))
                    }
                  >
                    {saving
                      ? "Saving..."
                      : templateLoading
                        ? "Loading template..."
                        : "Save Campaign"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {recipientCampaign && (
        <Dialog open onOpenChange={open => {
          if (!open) {
            setRecipientCampaign(null);
            setVersion(v => v + 1);
          }
        }}>
          <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-5xl">
            <DialogTitle>Recipients — {recipientCampaign.name}</DialogTitle>
            <DialogDescription>Select contacts with email permission.</DialogDescription>
            <div className="min-h-0 overflow-y-auto">
              <ContactPanel organizationId={recipientCampaign.organizationId}
                campaign={recipientCampaign} />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export function ContactPanel({ organizationId, campaign }: {
  organizationId: string;
  campaign?: EmailCampaign;
}) {
  const [audienceMode, setAudienceMode] =
    useState<CampaignAudienceMode>("all");

  const [source, setSource] = useState<EmailContactSource>(
    campaign ? "shared" : "audience"
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<(PageData & { contacts: EmailContact[] }) | null>(null);
  const [recipients, setRecipients] = useState<(PageData & { recipients: EmailContact[] }) | null>(null);
  const [recipientPage, setRecipientPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [emails, setEmails] = useState("");
  const [csvContacts, setCsvContacts] = useState<
    { email: string; name: string }[]
  >([]);
  const [csvName, setCsvName] = useState("");
  const [consentSource, setConsentSource] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const canEdit = !campaign || editable.includes(campaign.status);

  useEffect(() => {
    const controller = new AbortController();

    emailRequest<PageData & { contacts: EmailContact[] }>(
      organizationId,
      "/contacts?" + new URLSearchParams({ source, search, page: String(page) }),
      { signal: controller.signal }
    ).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(errorText(err));
    });

    return () => controller.abort();
  }, [organizationId, source, search, page, version]);

  useEffect(() => {
    if (!campaign) return;
    const controller = new AbortController();

    emailRequest<PageData & { recipients: EmailContact[] }>(
      organizationId,
      "/campaigns/" + campaign._id + "/recipients?page=" + recipientPage,
      { signal: controller.signal }
    ).then(result => {
      if (!controller.signal.aborted) setRecipients(result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(errorText(err));
    });

    return () => controller.abort();
  }, [organizationId, campaign, recipientPage, version]);

  async function addRecipients() {
    if (!campaign || !selected.length || saving || !canEdit) return;
    setSaving(true);
    setError("");

    try {
      const result = await emailRequest<{ added: number }>(
        organizationId, "/campaigns/" + campaign._id + "/recipients",
        emailMutation("POST", { source, contactIds: selected })
      );
      setSelected([]);
      setNotice(result.added + " recipients added.");
      setVersion(v => v + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function addAudience(
    selection: "all" | "groups",
    groupIds: string[]
  ) {
    if (!campaign || !canEdit || saving) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await emailRequest<{
        eligible: number;
        added: number;
        alreadyPresent: number;
        totalRecipients: number;
      }>(
        organizationId,
        "/campaigns/" + campaign._id +
          "/recipients/audience-selection",
        emailMutation("POST", {
          selection,
          groupIds,
        })
      );

      setNotice(
        `${result.added} recipients added. ` +
        `${result.alreadyPresent} already present. ` +
        `Total recipients: ${result.totalRecipients}.`
      );

      setSelected([]);
      setRecipientPage(1);
      setVersion(value => value + 1);
    } catch (error) {
      setError(errorText(error));
    } finally {
      setSaving(false);
    }
  }

  async function removeRecipient(id: string) {
    if (!campaign || saving || !canEdit) return;
    setSaving(true);
    setError("");

    try {
      await emailRequest(
        organizationId,
        "/campaigns/" + campaign._id + "/recipients/" + id,
        emailMutation("DELETE", {})
      );
      setVersion(v => v + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function readEmailCsv(file: File) {
    setError("");
    setCsvContacts([]);
    setCsvName("");

    try {
      if (file.size > 1024 * 1024) {
        throw new Error("Maximum CSV file size is 1 MB.");
      }

      const text = (await file.text()).replace(/^\uFEFF/, "");
      const rows: string[][] = [];
      let row: string[] = [];
      let cell = "";
      let quoted = false;

      for (let i = 0; i < text.length; i++) {
        const ch = text[i];

        if (ch === '"') {
          if (quoted && text[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            quoted = !quoted;
          }
        } else if (ch === "," && !quoted) {
          row.push(cell.trim());
          cell = "";
        } else if ((ch === "\n" || ch === "\r") && !quoted) {
          if (ch === "\r" && text[i + 1] === "\n") i++;
          row.push(cell.trim());
          if (row.some(Boolean)) rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }

      if (quoted) {
        throw new Error("Invalid CSV: unmatched quotation mark.");
      }

      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);

      if (!rows.length) {
        throw new Error("The CSV file is empty.");
      }

      const headers = rows[0].map(value =>
        value.trim().toLowerCase().replace(/[\s_-]+/g, "")
      );

      const emailIndex = headers.findIndex(value =>
        ["email", "emailaddress", "emailid"].includes(value)
      );

      const nameIndex = headers.findIndex(value =>
        ["name", "customername", "fullname"].includes(value)
      );

      if (emailIndex < 0) {
        throw new Error("CSV must contain an email column.");
      }

      const contacts = rows.slice(1).map(values => ({
        email: (values[emailIndex] || "").trim().toLowerCase(),
        name: nameIndex >= 0 ? (values[nameIndex] || "").trim() : "",
      })).filter(item => item.email);

      if (!contacts.length) {
        throw new Error("No email addresses found in the CSV.");
      }

      if (contacts.length > 1000) {
        throw new Error("Maximum 1000 contacts per import.");
      }

      setCsvContacts(contacts);
      setCsvName(file.name);
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function importEmails(event: FormEvent) {
    event.preventDefault();
    if (!confirmed || saving || !canEdit) return;

    setSaving(true);
    setError("");

    try {
      const manual = emails.split(/[\s,;]+/)
        .map(email => email.trim().toLowerCase())
        .filter(Boolean)
        .map(email => ({ email, name: "" }));

      const contacts = [...new Map(
        [...manual, ...csvContacts].map(item => [
          item.email.toLowerCase(), item
        ])
      ).values()];

      if (!contacts.length) {
        throw new Error("Enter email addresses or upload a CSV file.");
      }

      if (contacts.length > 1000) {
        throw new Error("Maximum 1000 contacts per import.");
      }

      const invalid = contacts.find(item =>
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email) ||
        item.email.length > 254 ||
        item.name.length > 150
      );

      if (invalid) {
        throw new Error("Invalid contact: " + invalid.email);
      }

      const result = await emailRequest<{
        imported: number;
        existing: number;
        suppressed: number;
        ineligible: number;
        contactIds: string[];
      }>(organizationId, "/audience/import", emailMutation("POST", {
        contacts, consentSource, confirmedEmailPermission: true,
      }));

      let added = 0;

      if (campaign && result.contactIds.length) {
        try {
          const membership = await emailRequest<{ added: number }>(
            organizationId,
            "/campaigns/" + campaign._id + "/recipients",
            emailMutation("POST", {
              source: "audience",
              contactIds: result.contactIds,
            })
          );

          added = membership.added;
        } catch (err) {
          setVersion(v => v + 1);
          throw new Error(
            "Contacts saved, but campaign assignment failed: " +
            errorText(err) + ". You can retry safely."
          );
        }
      }

      setNotice(
        (campaign ? `${added} campaign recipients added. ` : "") +
        `${result.imported} new contacts saved, ` +
        `${result.existing} existing, ` +
        `${result.suppressed} suppressed, ` +
        `${result.ineligible} ineligible.`
      );

      setCsvContacts([]);
      setCsvName("");
      setSelected([]);
      setSearch("");
      setRecipientPage(1);
      setImportOpen(false);
      setEmails("");
      setConfirmed(false);
      setSource("audience");
      setPage(1);
      setVersion(v => v + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

      {campaign && canEdit && (
        <>
          <CampaignAudienceTabs
            mode={audienceMode}
            disabled={saving}
            onChange={mode => {
              setAudienceMode(mode);
              setSelected([]);
              setError("");
              setNotice("");
            }}
          />

          {audienceMode !== "individual" && (
            <CampaignAudiencePicker
              key={organizationId + ":" + campaign._id}
              organizationId={organizationId}
              mode={audienceMode}
              channel="email"
              disabled={saving}
              onAdd={addAudience}
            />
          )}
        </>
      )}

      {(!campaign || audienceMode === "individual") && (
      <div className="flex flex-wrap items-center gap-2">
        <select className={input + " max-w-xs"} value={source}
          onChange={e => {
            setSource(e.target.value as EmailContactSource);
            setSelected([]);
            setPage(1);
          }}>
          <option value="shared">Master Contacts</option>
          <option value="audience">Email Contacts</option>
        </select>
        <input placeholder="Search name or email" className={input + " max-w-xs"}
          value={search} onChange={e => {
            setSearch(e.target.value);
            setPage(1);
            setSelected([]);
          }} />
        <button
          type="button"
          className={primary}
          disabled={!canEdit || saving}
          onClick={() => {
            setError("");
            setImportOpen(true);
          }}
        >
          <Plus size={16} /> Add Emails / Import CSV
        </button>
        {campaign && <button className={primary}
          disabled={saving || !selected.length || !canEdit}
          onClick={() => void addRecipients()}>
          Add Selected ({selected.length})
        </button>}
      </div>
      )}

      <div className={"grid gap-4 " +
        (campaign && audienceMode === "individual" ? "lg:grid-cols-2" : "")}>
        {(!campaign || audienceMode === "individual") && (
        <section className="rounded-xl border bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-semibold">Eligible Contacts</h3>
            {campaign && (
              <button
                type="button"
                className={secondary}
                disabled={!canEdit || saving || !data?.contacts.length}
                onClick={() => {
                  const ids = data?.contacts.map(item => item._id) || [];
                  setSelected(current =>
                    ids.every(id => current.includes(id))
                      ? current.filter(id => !ids.includes(id))
                      : [...new Set([...current, ...ids])]
                  );
                }}
              >
                {data?.contacts.length &&
                  data.contacts.every(item => selected.includes(item._id))
                  ? "Deselect Page"
                  : "Select All on Page"}
              </button>
            )}
          </div>
          <div className="divide-y divide-gray-100">
            {data?.contacts.map(contact => (
              <label key={contact._id} className="flex items-center gap-3 py-3 text-sm">
                {campaign && <input type="checkbox"
                  checked={selected.includes(contact._id)}
                  disabled={!canEdit || saving}
                  onChange={e => setSelected(current => e.target.checked
                    ? [...current, contact._id]
                    : current.filter(id => id !== contact._id))} />}
                <div className="min-w-0">
                  <p className="font-medium">{contact.name || contact.email}</p>
                  <p className="break-all text-gray-500">{contact.email}</p>
                </div>
              </label>
            ))}
            {!data?.contacts.length &&
              <p className="py-6 text-sm text-gray-500">No eligible contacts found.</p>}
          </div>

          <Pager page={page} total={data?.total || 0}
            size={data?.pageSize || 25} onChange={value => {
              setPage(value);
              setSelected([]);
            }} />
        </section>
        )}

        {campaign && <section className="rounded-xl border bg-white p-4">
          <h3 className="mb-3 font-semibold">Campaign Recipients</h3>
          <div className="divide-y divide-gray-100">
            {recipients?.recipients.map(contact => (
              <div key={contact._id} className="flex items-center justify-between gap-2 py-3 text-sm">
                <span className="break-all">{contact.email}</span>
                <button className={secondary} title="Remove recipient"
                  aria-label="Remove recipient" disabled={saving || !canEdit}
                  onClick={() => void removeRecipient(contact._id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            {!recipients?.recipients.length &&
              <p className="py-6 text-sm text-gray-500">No campaign recipients.</p>}
          </div>
          <Pager page={recipientPage} total={recipients?.total || 0}
            size={recipients?.pageSize || 25} onChange={setRecipientPage} />
        </section>}
      </div>

      <Dialog open={importOpen} onOpenChange={open => {
        if (!saving) setImportOpen(open);
      }}>
        <DialogContent className="sm:max-w-xl">
          <DialogTitle>
            {campaign ? "Add Campaign Recipients" : "Import Email Contacts"}
          </DialogTitle>
          <DialogDescription>
            Paste email addresses or upload a CSV.
            {campaign && " Eligible contacts will be added directly to this campaign."}
          </DialogDescription>

          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <form onSubmit={importEmails} className="space-y-4">
            <div className="space-y-2 rounded-xl border bg-gray-50 p-3">
              <p className="text-sm font-medium">Import CSV File</p>

              <input
                type="file"
                accept=".csv,text/csv"
                className={input}
                disabled={saving}
                onChange={event => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void readEmailCsv(file);
                }}
              />

              <p className="text-xs text-gray-500">
                CSV columns: email, name (optional).
                Maximum 1000 contacts per import.
              </p>

              <button
                type="button"
                className={secondary}
                onClick={() => {
                  const url = URL.createObjectURL(new Blob(
                    ["email,name\\ncustomer@example.com,Customer\\n".replace(/\\n/g, "\n")],
                    { type: "text/csv" }
                  ));
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "email-contacts-sample.csv";
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
              >
                Download Sample CSV
              </button>

              {csvName && (
                <div className="flex items-center justify-between text-sm text-emerald-700">
                  <span>{csvName} — {csvContacts.length} contacts</span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setCsvContacts([]);
                      setCsvName("");
                    }}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <p className="text-sm font-medium">Or paste email addresses</p>
            <p className="text-xs text-gray-500">
              Separate addresses with commas, spaces or new lines.
            </p>

            <textarea rows={5} className={input}
              placeholder="customer@example.com"
              value={emails} onChange={e => setEmails(e.target.value)} />

            <label className="block space-y-1 text-sm">
              <span>Source of email permission</span>
              <input required className={input} value={consentSource}
                onChange={e => setConsentSource(e.target.value)} />
            </label>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" required checked={confirmed}
                onChange={e => setConfirmed(e.target.checked)} />
              <span>I confirm these contacts have given permission to receive email campaigns.</span>
            </label>

            <button type="submit" className={primary}
              disabled={!confirmed || saving}>
              {saving ? "Importing..." : "Import Contacts"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmailExecutionReports({
  organizationId,
  campaign,
  onClose,
}: {
  organizationId: string;
  campaign: EmailCampaign;
  onClose: () => void;
}) {
  const [runs, setRuns] = useState<
    (PageData & { runs: EmailCampaignRun[] }) | null
  >(null);

  const [runPage, setRunPage] = useState(1);
  const [recipientPage, setRecipientPage] = useState(1);
  const [selectedId, setSelectedId] = useState("");
  const [recipients, setRecipients] = useState<
    (PageData & { recipients: EmailRunRecipient[] }) | null
  >(null);

  const [loading, setLoading] = useState(true);
  const [recipientLoading, setRecipientLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [recipientError, setRecipientError] = useState("");

  const base = "/campaigns/" + campaign._id + "/runs";

  // Reset view state before committing a render for changed request inputs.
  const resetInputs9 = [organizationId, base, runPage];
  const [previousResetInputs9, setPreviousResetInputs9] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs9 === null || resetInputs9.some((value, index) => !Object.is(value, previousResetInputs9[index]))) {
    setPreviousResetInputs9(resetInputs9);
    setLoading(true);
    setReportError("");
  }
  useEffect(() => {
    const controller = new AbortController();

    emailRequest<PageData & { runs: EmailCampaignRun[] }>(
      organizationId,
      base + "?page=" + runPage,
      { signal: controller.signal }
    ).then(result => {
      if (controller.signal.aborted) return;

      setRuns(result);
      setRecipientPage(1);

      setSelectedId(current =>
        result.runs.some(run => run._id === current)
          ? current
          : result.runs[0]?._id || ""
      );
    }).catch(err => {
      if (!controller.signal.aborted) {
        setReportError(errorText(err));
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [organizationId, base, runPage]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs10 = [organizationId, base, selectedId, recipientPage];
  const [previousResetInputs10, setPreviousResetInputs10] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs10 === null || resetInputs10.some((value, index) => !Object.is(value, previousResetInputs10[index]))) {
    setPreviousResetInputs10(resetInputs10);
    if (Boolean(selectedId)) {
    setRecipientLoading(true);
    setRecipientError("");
    setRecipients(null);
    }
  }
  useEffect(() => {
    if (!selectedId) return;

    const controller = new AbortController();

    emailRequest<PageData & { recipients: EmailRunRecipient[] }>(
      organizationId,
      base + "/" + selectedId + "/recipients?page=" + recipientPage,
      { signal: controller.signal }
    ).then(result => {
      if (!controller.signal.aborted) setRecipients(result);
    }).catch(err => {
      if (!controller.signal.aborted) {
        setRecipientError(errorText(err));
      }
    }).finally(() => {
      if (!controller.signal.aborted) {
        setRecipientLoading(false);
      }
    });

    return () => controller.abort();
  }, [organizationId, base, selectedId, recipientPage]);

  const selected = runs?.runs.find(run => run._id === selectedId);

  function formatDate(value: string) {
    return new Date(value).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  return (
    <Dialog open onOpenChange={open => {
      if (!open) onClose();
    }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-6xl">
        <DialogTitle>{campaign.name} — Execution Reports</DialogTitle>

        <DialogDescription>
          SMTP accepted does not mean delivered. Open and click signals may be automated, not proof of reading. Bounces reported by the mailbox are unverified. All timestamps are in IST.
        </DialogDescription>

        {reportError && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {reportError}
          </p>
        )}

        <div className="space-y-3">
          <h3 className="font-semibold">Execution history</h3>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {["Run", "Created (IST)", "Mode", "Recipients", "Status", "Action"].map(label => (
                    <th key={label} className="whitespace-nowrap p-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y">
                {runs?.runs.map(run => (
                  <tr
                    key={run._id}
                    className={selectedId === run._id ? "bg-emerald-50" : ""}
                  >
                    <td className="p-3 font-medium">#{run.runNumber}</td>
                    <td className="whitespace-nowrap p-3">
                      {formatDate(run.createdAt)}
                    </td>
                    <td className="p-3">
                      {run.mode === "dry_run" ? "Dry Run" : "Live"}
                    </td>
                    <td className="p-3">{run.totalRecipients}</td>
                    <td className="p-3 capitalize">{run.status}</td>
                    <td className="p-3">
                      <button
                        type="button"
                        className={secondary}
                        disabled={selectedId === run._id}
                        onClick={() => {
                          setRecipientPage(1);
                          setRecipients(null);
                          setSelectedId(run._id);
                        }}
                      >
                        {selectedId === run._id ? "Selected" : "View"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {(loading || !runs?.runs.length) && (
              <p className="p-6 text-center text-sm text-gray-500">
                {loading ? "Loading executions..." : "No execution records yet."}
              </p>
            )}
          </div>

          <Pager
            page={runPage}
            total={runs?.total || 0}
            size={runs?.pageSize || 25}
            onChange={setRunPage}
          />
        </div>

        {selected && (
          <div className="space-y-4">
            <h3 className="font-semibold">
              Run #{selected.runNumber} — Summary
            </h3>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Recipients", selected.totalRecipients],
                ["Simulated", selected.simulatedCount],
                ["SMTP accepted", selected.sentCount],
                ["Confirmed delivered", selected.deliveredCount],
                ["Failed", selected.failedCount],
                ["Bounced", selected.bouncedCount],
                ["Skipped", selected.skippedCount],
                ["Open signals", selected.openedCount],
                ["Click signals", selected.clickedCount],
                ["Replies", selected.repliedCount],
                ["Reported bounces", selected.reportedBounceCount],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border bg-white p-4">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {value || 0}
                  </p>
                </div>
              ))}
            </div>

            {selected.mode === "dry_run" && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                Dry Run: No actual emails were sent.
              </p>
            )}

            <h3 className="font-semibold">Recipient results</h3>

            {recipientError && (
              <p role="alert" className="text-sm text-red-700">
                {recipientError}
              </p>
            )}

            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    {["Name", "Email", "Status", "Open signal", "Click signal", "Reply", "Reported bounce", "Details"].map(label => (
                      <th key={label} className="p-3">{label}</th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {recipients?.recipients.map(row => (
                    <tr key={row._id}>
                      <td className="p-3">{row.name || "—"}</td>
                      <td className="p-3">{row.email}</td>
                      <td className="p-3 capitalize">{row.status === "sent" ? "SMTP accepted" : row.status}</td>
                      {[row.openedAt,row.clickedAt,row.repliedAt,row.bounceReportedAt].map((date,i)=><td key={i} className="p-3">{date ? new Date(date).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}) : "—"}</td>)}
                      <td className="p-3 text-gray-500">
                        {row.errorMessage || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {(recipientLoading || !recipients?.recipients.length) && (
                <p className="p-6 text-center text-sm text-gray-500">
                  {recipientLoading ? "Loading recipients..." : "No recipient records."}
                </p>
              )}
            </div>

            <Pager
              page={recipientPage}
              total={recipients?.total || 0}
              size={recipients?.pageSize || 25}
              onChange={setRecipientPage}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function nextEmailScheduleMinute() {
  const nextMinute = Math.floor(Date.now() / 60000) * 60000 + 60000;

  return new Date(nextMinute + 330 * 60000)
    .toISOString()
    .slice(0, 16);
}

function formatEmailSchedule(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function EmailSuppressionPanel({
  organizationId,
}: {
  organizationId: string;
}) {
  interface SuppressedEmail {
    _id: string;
    email: string;
    reason: string;
    suppressedAt: string;
  }

  const [data, setData] = useState<
    (PageData & { rows: SuppressedEmail[] }) | null
  >(null);

  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Reset view state before committing a render for changed request inputs.
  const resetInputs11 = [organizationId, page, version];
  const [previousResetInputs11, setPreviousResetInputs11] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs11 === null || resetInputs11.some((value, index) => !Object.is(value, previousResetInputs11[index]))) {
    setPreviousResetInputs11(resetInputs11);
    setLoading(true);
  }
  useEffect(() => {
    const controller = new AbortController();

    emailRequest<PageData & { rows: SuppressedEmail[] }>(
      organizationId,
      "/suppression?page=" + page,
      { signal: controller.signal }
    ).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(errorText(err));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [organizationId, page, version]);

  async function suppress(event: FormEvent) {
    event.preventDefault();

    if (saving || !email.trim()) return;

    if (!window.confirm(
      "Exclude " + email.trim() + " from future email campaigns?"
    )) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await emailRequest(
        organizationId,
        "/suppression",
        emailMutation("POST", {
          email: email.trim(),
          confirmed: true,
        })
      );

      setEmail("");
      setNotice("Email address suppressed.");
      setPage(1);
      setVersion(value => value + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="font-semibold">Suppressed Emails</h2>

      <form onSubmit={suppress} className="flex flex-wrap items-center gap-2">
        <input
          required
          type="email"
          className={emailConfigInput + " max-w-sm"}
          placeholder="Email address"
          aria-label="Email address to suppress"
          value={email}
          onChange={event => setEmail(event.target.value)}
          disabled={saving}
        />

        <button type="submit" className={primary} disabled={saving}>
          {saving ? "Saving..." : "Suppress Email"}
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-4">Email Address</th>
              <th className="p-4">Reason</th>
              <th className="p-4">Suppressed (IST)</th>
            </tr>
          </thead>

          <tbody className="divide-y">
            {data?.rows.map(row => (
              <tr key={row._id}>
                <td className="p-4">{row.email}</td>
                <td className="p-4 capitalize">{row.reason}</td>
                <td className="p-4">
                  {formatEmailSchedule(row.suppressedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {(loading || !data?.rows.length) && (
          <p className="p-8 text-center text-sm text-gray-500">
            {loading ? "Loading..." : "No suppressed email addresses."}
          </p>
        )}

        <div className="px-4">
          <Pager
            page={page}
            total={data?.total || 0}
            size={data?.pageSize || 25}
            onChange={setPage}
          />
        </div>
      </div>
    </section>
  );
}
