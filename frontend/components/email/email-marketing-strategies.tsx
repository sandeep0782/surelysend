"use client";
import { useWorkspaceUser } from "@/components/organization/workspace-context";
import CampaignPagination from "@/components/admin/campaign-pagination";

import { useEffect, useState } from "react";
import {
  Plus, RefreshCw, CalendarDays,
  Play, Pause, Archive, Pencil, History, X,
} from "lucide-react";

type Strategy = Omit<Form, "startAt" | "endAt"> & {
  _id: string; status: string; startAt?: string; endAt?: string;
  lastError?: string; executionCount?: number; nextExecutionAt?: string; lastExecutionAt?: string;
};
type NamedItem = { _id: string; name: string };
type TemplateItem = NamedItem & { collectionIds?: string[] };
type SenderItem = { _id: string; fromEmail: string; verificationStatus: string; enabled?: boolean };
type AudienceContact = { _id: string; name?: string; email?: string };
type ExecutionRow = { _id: string; scheduledFor?: string; errorMessage?: string; triggeredBy: string; executionMode: string; recipientCount: number; status: string };
type Options = { senders?: SenderItem[]; templates?: TemplateItem[]; collections?: NamedItem[]; consentedCount?: number };
type Page<T> = { items?: T[]; totalPages?: number; total?: number };
type Organization = { _id: string; name: string; status?: string };
type OrganizationResponse = Organization[] | { organizations?: Organization[]; items?: Organization[]; data?: Organization[] };
type DatePreview = { dates?: string[] };

const field = "w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900";
const btn = "inline-flex items-center justify-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm font-medium disabled:opacity-50";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50";

const strategyTypes = [
  "new_arrivals", "bestsellers", "promotional",
  "clearance", "festive", "featured", "custom",
];

const weekdays = [
  "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat",
];

function emptyForm() {
  return {
    name: "",
    description: "",
    strategyType: "custom",
    collection: "",
    template: "",
    sender: "",
    audienceType: "selected",
    contactIds: [] as string[],
    frequency: "weekly",
    timezone: "Asia/Kolkata",
    sendTime: "10:00",
    weekdays: [1],
    dayOfMonth: 1,
    startAt: "",
    endAt: "",
    executionMode: "dry_run",
    triggerMode: "manual",
    dailySendLimit: 100,
  };
}

type Form = ReturnType<typeof emptyForm>;

async function request<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown
): Promise<T> {
  const response = await fetch("/api/proxy" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    ...(body !== undefined ? {
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(body),
    } : {}),
  });

  const result = await response.json().catch(() => null);

  if (!response.ok || result?.success === false || !result) {
    throw new Error(result?.message || "Request failed.");
  }

  return result.data ?? result;
}

function readable(value: string) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, char => char.toUpperCase());
}

function dateLabel(value?: string, timezone = "Asia/Kolkata") {
  if (!value) return "—";

  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: timezone,
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function localDate(value?: string) {
  if (!value) return "";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) return "";

  return new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 16);
}

function payload(form: Form) {
  return {
    ...form,
    startAt: form.startAt
      ? new Date(form.startAt).toISOString() : null,
    endAt: form.endAt
      ? new Date(form.endAt).toISOString() : null,
  };
}

export default function EmailMarketingStrategies() {
  const tenant = useWorkspaceUser();
  const canWrite = !tenant || tenant.role !== "viewer";
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [options, setOptions] = useState<Options>({});
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState<number | undefined>(undefined);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [revision, setRevision] = useState(0);

  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState<Form>(emptyForm);
  const [dates, setDates] = useState<string[]>([]);

  const senderOptions: SenderItem[] = options.senders || [];

  const verifiedSenders = senderOptions.filter(row =>
    row.verificationStatus === "verified" &&
    row.enabled !== false
  );

  const chosenSender = senderOptions.find(
    row => String(row._id) === form.sender
  );

  const showSenderInContent =
    !chosenSender ||
    verifiedSenders.length !== 1 ||
    chosenSender.verificationStatus !== "verified";

  const [contacts, setContacts] = useState<AudienceContact[]>([]);
  const [contactPage, setContactPage] = useState(1);
  const [contactPages, setContactPages] = useState(1);
  const [search, setSearch] = useState("");
  const [contactLoading, setContactLoading] = useState(false);

  const [history, setHistory] = useState<Strategy | null>(null);
  const [historyRows, setHistoryRows] = useState<ExecutionRow[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPages, setHistoryPages] = useState(1);

  const base = "/email-marketing-strategies/admin/" +
    encodeURIComponent(organizationId);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [tenant];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    if (tenant) { setOrganizations([tenant.organization]); setOrganizationId(tenant.organization._id); }
  }
  useEffect(() => {
    let active = true;

    if (tenant) {   return; }
    request<OrganizationResponse>("/organizations").then(result => {
      if (!active) return;

      const rows = Array.isArray(result)
        ? result
        : result.organizations || result.items || result.data || [];

      const available = rows.filter(
        (row: Organization) => row.status === "active"
      );

      setOrganizations(available);

      if (available.length) {
        setOrganizationId(String(available[0]._id));
      }
    }).catch(e => {
      if (active) setError(e.message);
    });

    return () => {active = false;};
  }, [tenant]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [base, organizationId, page, includeArchived, revision];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    if (Boolean(organizationId)) {
    setLoading(true);
    setStrategies([]);
    setTotalRecords(undefined);
    setOptions({});
    }
  }
  useEffect(() => {
    if (!organizationId) return;

    let active = true;

    Promise.all([
      request<Page<Strategy>>(base + "?page=" + page +
        "&limit=25&includeArchived=" + includeArchived),
      request<Options>(base + "/options"),
    ]).then(([list, config]) => {
      if (!active) return;

      setStrategies(list.items || []);
      setTotalRecords(typeof list.total === "number" ? list.total : undefined);
      setTotalPages(Math.max(1, list.totalPages || 1));
      setOptions(config);
    }).catch(e => {
      if (active) setError(e.message);
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {active = false;};
  }, [base, organizationId, page, includeArchived, revision]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [
    base, organizationId, editorOpen,
    form.audienceType, contactPage, search,
  ];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    if (Boolean(organizationId && editorOpen && form.audienceType === "selected")) {
    setContactLoading(true);
    setContacts([]);
    }
  }
  useEffect(() => {
    if (
      !organizationId ||
      !editorOpen ||
      form.audienceType !== "selected"
    ) return;

    let active = true;

    const timer = setTimeout(() => {
      request<Page<AudienceContact>>(
        base + "/audience?page=" + contactPage +
        "&limit=25&search=" + encodeURIComponent(search)
      ).then(result => {
        if (!active) return;

        setContacts(result.items || []);
        setContactPages(Math.max(1, result.totalPages || 1));
      }).catch(e => {
        if (active) setError(e.message);
      }).finally(() => {
        if (active) setContactLoading(false);
      });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    base, organizationId, editorOpen,
    form.audienceType, contactPage, search,
  ]);

  const historyId = history?._id;

  // Reset view state before committing a render for changed request inputs.
  const resetInputs4 = [base, organizationId, historyId, historyPage, revision];
  const [previousResetInputs4, setPreviousResetInputs4] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs4 === null || resetInputs4.some((value, index) => !Object.is(value, previousResetInputs4[index]))) {
    setPreviousResetInputs4(resetInputs4);
    if (Boolean(historyId && organizationId)) {
    setHistoryRows([]);
    }
  }
  useEffect(() => {
    if (!historyId || !organizationId) return;

    let active = true;

    request<Page<ExecutionRow>>(
      base + "/" + historyId +
      "/executions?page=" + historyPage + "&limit=25"
    ).then(result => {
      if (!active) return;

      setHistoryRows(result.items || []);
      setHistoryPages(Math.max(1, result.totalPages || 1));
    }).catch(e => {
      if (active) setError(e.message);
    });

    return () => {active = false;};
  }, [base, organizationId, historyId, historyPage, revision]);

  function update<K extends keyof Form>(
    key: K,
    value: Form[K]
  ) {
    setForm(current => ({
      ...current,
      [key]: value,
      ...(key === "collection" ? {template: ""} : {}),
    }));

    setDates([]);
  }

  useEffect(() => {
    if (
      !editorOpen ||
      !organizationId ||
      busy ||
      !form.name.trim() ||
      !form.collection ||
      !form.template ||
      !form.sender ||
      (form.audienceType === "selected" && !form.contactIds.length) ||
      (form.frequency === "once" && !form.startAt) ||
      (form.frequency === "weekly" && !form.weekdays.length)
    ) return;

    let active = true;

    const timer = setTimeout(async () => {
      try {
        const result = await request<DatePreview>(
        base + "/preview-schedule",
        "POST",
        payload(form)
      );
        if (active) setDates(result.dates || []);
      } catch {
        // The manual preview remains available for validation details.
      }
    }, 700);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [editorOpen, organizationId, base, form, busy]);

  function openEditor(row?: Strategy) {
    if (!canWrite) return;
    setError("");
    setNotice("");
    setDates([]);
    setContacts([]);
    setSearch("");
    setContactPage(1);

    if (row) {
      const next = emptyForm();

      const saved: Partial<Form> = row;
      function copyField<K extends keyof Form>(key: K) {
        const value = saved[key];
        if (value !== undefined && value !== null) next[key] = value;
      }
      for (const key of Object.keys(next) as (keyof Form)[]) copyField(key);

      next.startAt = localDate(row.startAt);
      next.endAt = localDate(row.endAt);
      next.contactIds = (row.contactIds || []).map(String);

      setForm(next);
      setEditingId(String(row._id));
    } else {
      const next = emptyForm();

      if (verifiedSenders.length === 1) {
        next.sender = String(verifiedSenders[0]._id);
      }

      setForm(next);
      setEditingId("");
    }

    setEditorOpen(true);
  }

  async function perform(
    fn: () => Promise<void>
  ) {
    if (busy) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    void perform(async () => {
      await request(
        base + (editingId ? "/" + editingId : ""),
        editingId ? "PATCH" : "POST",
        payload(form)
      );

      setEditorOpen(false);
      setNotice("Marketing strategy saved.");
      setRevision(value => value + 1);
    });
  }

  function preview() {
    void perform(async () => {
      const result = await request<DatePreview>(
        base + "/preview-schedule",
        "POST",
        payload(form)
      );

      setDates(result.dates || []);

      if (!result.dates?.length) {
        setNotice("No future execution dates available.");
      }
    });
  }

  function action(row: Strategy, operation: string) {
    if (!canWrite) return;
    const live = row.executionMode === "live";

    if (
      live &&
      ["activate", "run"].includes(operation)
    ) {
      const message = operation === "activate"
        ? "Activate this LIVE strategy? Automatic mode may send real emails when the worker is enabled."
        : "Run this LIVE strategy now? Real emails may be sent to consenting recipients.";

      if (!window.confirm(message)) return;
    }

    if (
      operation === "archive" &&
      !window.confirm("Archive this marketing strategy?")
    ) return;

    void perform(async () => {
      await request(
        base + "/" + row._id + "/" + operation,
        "POST",
        operation === "run"
          ? {
              requestId: crypto.randomUUID(),
              confirmLive: live,
            }
          : operation === "activate"
            ? {confirmLive: live}
            : {}
      );

      setNotice(
        operation === "run"
          ? "Campaign generated and queued. Review Email Campaigns for delivery status."
          : "Strategy updated successfully."
      );

      setRevision(value => value + 1);
    });
  }

  const compatibleTemplates = (options.templates || [])
    .filter((template: TemplateItem) =>
      template.collectionIds?.length === 1 &&
      template.collectionIds[0] === form.collection
    );

  function nameOf(
    items: NamedItem[] | undefined,
    id: string
  ) {
    return items?.find(
      item => String(item._id) === String(id)
    )?.name || "Unavailable";
  }

  return (
    <div className="w-full min-w-0 space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            Marketing Automation
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage automated email campaigns, schedules and execution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
<button
          className="ss-campaign-refresh"
          disabled={loading || busy}
          onClick={() => setRevision(n => n + 1)}
        >
          <RefreshCw size={16} /> Refresh
        </button>
<button
          className="ss-campaign-create"
          disabled={!canWrite || !organizationId || busy || loading}
          onClick={() => openEditor()}
        >
          <Plus size={16} /> Create Strategy
        </button>
</div>
      </div>

      <div className="ss-campaign-toolbar flex flex-wrap items-center gap-3">
        {!tenant && <select
          className={field + " h-10 w-auto min-w-[200px] max-w-sm"}
          value={organizationId}
          disabled={busy || editorOpen}
          onChange={e => {
            setOrganizationId(e.target.value);
            setPage(1);
            setHistory(null);
            setError("");
            setNotice("");
          }}
        >
          <option value="">Select organization</option>
          {organizations.map(row => (
            <option key={row._id} value={row._id}>
              {row.name}
            </option>
          ))}
        </select>}

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={e => {
              setIncludeArchived(e.target.checked);
              setPage(1);
            }}
          />
          Include archived
        </label>

      </div>

      {error && !editorOpen && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {notice && !editorOpen && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <div className="ss-campaign-table-frame overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="ss-campaign-table w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                {[
                  "Strategy",
                  "Collection / Template",
                  "Frequency / Trigger",
                  "Mode",
                  "Campaigns",
                  "Next / Last Execution",
                  "Status",
                  "Actions"
                ].map(label => (
                  <th key={label} className="whitespace-nowrap px-4 py-3">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {strategies.map(row => (
                <tr key={row._id} className="align-middle hover:bg-gray-50/50">

                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">
                      {row.name}
                    </div>
                    <div className="mt-1 text-xs text-gray-500">
                      {readable(row.strategyType)}
                    </div>
                    {row.lastError && (
                      <p className="mt-2 max-w-xs break-words rounded bg-red-50 p-2 text-xs text-red-700">
                        {row.lastError}
                      </p>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <div>
                      {nameOf(options.collections, row.collection)}
                    </div>
                    <div className="mt-1 text-xs text-gray-500">
                      {nameOf(options.templates, row.template)}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <div>{readable(row.frequency)}</div>
                    <div className="mt-1 text-xs text-gray-500">
                      {readable(row.triggerMode)}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <span className={
                      "inline-flex rounded-full px-2.5 py-1 text-xs font-medium " +
                      (row.executionMode === "live"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-gray-100 text-gray-700")
                    }>
                      {readable(row.executionMode)}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    {row.executionCount || 0}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <div>
                      {dateLabel(row.nextExecutionAt, row.timezone)}
                    </div>
                    <div className="mt-1 text-xs text-gray-500">
                      Last: {dateLabel(row.lastExecutionAt, row.timezone)}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <span className={
                      "inline-flex rounded-full px-2.5 py-1 text-xs font-medium " +
                      (row.status === "active"
                        ? "bg-emerald-50 text-emerald-700"
                        : row.status === "paused"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-gray-100 text-gray-700")
                    }>
                      {readable(row.status)}
                    </span>
                  </td>

                  <td className="min-w-[240px] px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
              {["draft", "paused"].includes(row.status) && (
                <>
                  <button className={btn} disabled={!canWrite || busy}
                    onClick={() => openEditor(row)}>
                    <Pencil size={14}/> Edit
                  </button>

                  <button className={primary} disabled={!canWrite || busy}
                    onClick={() => action(row, "activate")}>
                    <Play size={14}/> Activate
                  </button>

                  <button className={btn} disabled={!canWrite || busy}
                    onClick={() => action(row, "archive")}>
                    <Archive size={14}/> Archive
                  </button>
                </>
              )}

              {row.status === "active" && (
                <>
                  <button className={primary} disabled={!canWrite || busy}
                    onClick={() => action(row, "run")}>
                    <Play size={14}/> Run Now
                  </button>

                  <button className={btn} disabled={!canWrite || busy}
                    onClick={() => action(row, "pause")}>
                    <Pause size={14}/> Pause
                  </button>
                </>
              )}

              <button className={btn}
                onClick={() => {
                  setHistoryRows([]);
                  setHistoryPage(1);
                  setHistory(row);
                }}>
                <History size={14}/> History
              </button>
            </div>
                  </td>

                </tr>
              ))}

              {loading && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                    Loading marketing strategies...
                  </td>
                </tr>
              )}

              {!loading && !strategies.length && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center">
                    <p className="font-medium text-gray-700">
                      No marketing strategies yet
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      Create a strategy using an existing dynamic email template.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CampaignPagination page={page} total={totalRecords} size={25} pages={totalPages} count={strategies.length} loading={loading} onChange={setPage} />

      {editorOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3">
          <div role="dialog" aria-modal="true" aria-label="Marketing strategy editor"
            className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">

            <div className="flex items-center justify-between border-b p-4">
              <h2 className="text-lg font-semibold">
                {editingId ? "Edit Strategy" : "Create Marketing Automation"}
              </h2>
              <button disabled={busy}
                aria-label="Close editor"
                onClick={() => setEditorOpen(false)}>
                <X size={21}/>
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto p-4">
              {error && (
                <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              {notice && (
                <p className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">
                  {notice}
                </p>
              )}

              {/* Campaign content */}
              <section className="space-y-4">
                <h3 className="font-semibold">
                  Campaign Content
                </h3>

                <label className="block space-y-1 text-sm">
                  <span>Strategy Name</span>
                  <input
                    className={field}
                    maxLength={150}
                    placeholder="e.g. Weekly New Arrivals"
                    value={form.name}
                    onChange={e => update("name", e.target.value)}
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>Product Collection</span>
                    <select className={field} value={form.collection}
                      onChange={e => update("collection", e.target.value)}>
                      <option value="">Select collection</option>
                      {(options.collections || []).map(row => (
                        <option key={row._id} value={row._id}>
                          {row.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-sm">
                    <span>Email Template</span>
                    <select className={field}
                      value={form.template}
                      disabled={!form.collection}
                      onChange={e => update("template", e.target.value)}>
                      <option value="">Select template</option>
                      {compatibleTemplates.map(row => (
                        <option key={row._id} value={row._id}>
                          {row.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {showSenderInContent && (
                  <label className="block space-y-1 text-sm">
  <span>Email Sender</span>
  <select className={field} value={form.sender}
    onChange={e => update("sender", e.target.value)}>
    <option value="">Select sender</option>
    {senderOptions.map(row => (
      <option key={row._id} value={row._id}>
        {row.fromEmail} ({row.verificationStatus})
      </option>
    ))}
  </select>
</label>
                )}

                {!showSenderInContent && chosenSender && (
                  <p className="text-xs text-gray-500">
                    Sender: {chosenSender.fromEmail}
                  </p>
                )}

                {form.collection && !compatibleTemplates.length && (
                  <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                    <p>
                      No matching dynamic collection template found.
                      Create a template containing a dynamic block linked
                      to this product collection.
                    </p>

                    <div className="flex flex-wrap items-center gap-3">
                      <a href={tenant ? "/dashboard/email-campaigns" : "/admin/email-campaigns"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium underline">
                        Open Email Templates
                      </a>

                      <button type="button" className={btn}
                        disabled={busy || loading}
                        onClick={() => setRevision(value => value + 1)}>
                        Refresh Templates
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Customer audience */}
              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">
                  Customer Audience
                </h3>

                <select className={field} value={form.audienceType}
                  onChange={e => update("audienceType", e.target.value)}>
                  <option value="selected">
                    Selected consenting contacts
                  </option>
                  <option value="all_consented">
                    All consenting contacts ({options.consentedCount || 0})
                  </option>
                </select>

                {form.audienceType === "selected" && (
                  <details className="rounded-lg border bg-white">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 text-sm font-medium">
                      <span>Choose Customers</span>
                      <span className="text-emerald-700">
                        {form.contactIds.length} selected
                      </span>
                    </summary>

                    <div className="space-y-3 border-t p-3">
                      <input className={field}
                        placeholder="Search customer name or email"
                        value={search}
                        onChange={e => {
                          setSearch(e.target.value);
                          setContactPage(1);
                        }}
                      />

                      <div className="flex flex-wrap gap-2">
                        <button className={btn}
                          disabled={contactLoading}
                          onClick={() => update(
                            "contactIds",
                            [...new Set([
                              ...form.contactIds,
                              ...contacts.map(row => String(row._id)),
                            ])].slice(0, 10000)
                          )}>
                          Select current page
                        </button>

                        <button className={btn}
                          onClick={() => update("contactIds", [])}>
                          Clear selection
                        </button>
                      </div>

                      <div className="max-h-48 divide-y overflow-y-auto">
                        {contacts.map(row => (
                          <label key={row._id}
                            className="flex items-center gap-3 py-2 text-sm">
                            <input type="checkbox"
                              checked={form.contactIds.includes(
                                String(row._id)
                              )}
                              onChange={e => update(
                                "contactIds",
                                e.target.checked
                                  ? [...new Set([
                                      ...form.contactIds,
                                      String(row._id)
                                    ])].slice(0, 10000)
                                  : form.contactIds.filter(
                                      id => id !== String(row._id)
                                    )
                              )}
                            />

                            <span>{row.name || row.email}</span>

                            {row.name && (
                              <span className="text-xs text-gray-500">
                                {row.email}
                              </span>
                            )}
                          </label>
                        ))}

                        {contactLoading && (
                          <p className="py-3 text-sm text-gray-500">
                            Loading contacts...
                          </p>
                        )}

                        {!contactLoading && !contacts.length && (
                          <p className="py-3 text-sm text-gray-500">
                            No consenting contacts found.
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button className={btn}
                          disabled={contactPage <= 1 || contactLoading}
                          onClick={() => setContactPage(n => n - 1)}>
                          Previous
                        </button>

                        <span className="text-xs">
                          {contactPage} / {contactPages}
                        </span>

                        <button className={btn}
                          disabled={contactPage >= contactPages || contactLoading}
                          onClick={() => setContactPage(n => n + 1)}>
                          Next
                        </button>
                      </div>
                    </div>
                  </details>
                )}

                {form.audienceType === "all_consented" && (
                  <p className="text-xs text-amber-700">
                    Each execution can include all currently eligible
                    consenting contacts.
                  </p>
                )}
              </section>

              {/* Marketing schedule */}
              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">
                  Marketing Schedule
                </h3>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>Frequency</span>
                    <select className={field} value={form.frequency}
                      onChange={e => update("frequency", e.target.value)}>
                      {["once", "daily", "weekly", "monthly"].map(value => (
                        <option key={value} value={value}>
                          {readable(value)}
                        </option>
                      ))}
                    </select>
                  </label>

                  {form.frequency === "once" ? (
                    <label className="space-y-1 text-sm">
                      <span>Execution Date and Time</span>
                      <input className={field} type="datetime-local"
                        value={form.startAt}
                        onChange={e => update("startAt", e.target.value)}
                      />
                    </label>
                  ) : (
                    <label className="space-y-1 text-sm">
                      <span>
                        Send Time ({form.timezone === "Asia/Kolkata"
                          ? "IST" : form.timezone})
                      </span>
                      <input type="time" className={field}
                        value={form.sendTime}
                        onChange={e => update("sendTime", e.target.value)}
                      />
                    </label>
                  )}
                </div>

                {form.frequency === "once" && (
                  <p className="text-xs text-gray-500">
                    The execution date uses your device time zone.
                  </p>
                )}

                {form.frequency === "weekly" && (
                  <div className="flex flex-wrap gap-2">
                    {weekdays.map((day, index) => (
                      <button key={day} type="button"
                        aria-pressed={form.weekdays.includes(index)}
                        className={form.weekdays.includes(index) ? primary : btn}
                        onClick={() => update(
                          "weekdays",
                          form.weekdays.includes(index)
                            ? form.weekdays.filter(n => n !== index)
                            : [...form.weekdays, index]
                        )}>
                        {day}
                      </button>
                    ))}
                  </div>
                )}

                {form.frequency === "monthly" && (
                  <label className="block max-w-xs space-y-1 text-sm">
                    <span>Day of Month</span>
                    <select className={field} value={form.dayOfMonth}
                      onChange={e => update(
                        "dayOfMonth", Number(e.target.value)
                      )}>
                      {Array.from({length: 31}, (_, i) => i + 1).map(day => (
                        <option key={day} value={day}>{day}</option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="block space-y-1 text-sm">
                  <span>Execution Mode</span>
                  <select className={field} value={form.executionMode}
                    onChange={e => update("executionMode", e.target.value)}>
                    <option value="dry_run">Dry Run</option>
                    <option value="live">Live Email</option>
                  </select>
                </label>

                {form.executionMode === "live" && (
                  <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    Live execution sends real emails. Activation and manual
                    execution require confirmation.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button className={btn} disabled={busy}
                    onClick={preview}>
                    <CalendarDays size={15}/> Preview Schedule
                  </button>

                  {!!dates.length && (
                    <span className="text-sm text-emerald-700">
                      Next: {dateLabel(dates[0], form.timezone)}
                    </span>
                  )}
                </div>

                {dates.length > 1 && (
                  <details className="rounded-lg border bg-gray-50 p-3">
                    <summary className="cursor-pointer text-sm font-medium">
                      View upcoming executions
                    </summary>

                    <div className="mt-2">
                      {dates.slice(1).map(date => (
                        <p key={date} className="py-1 text-sm">
                          {dateLabel(date, form.timezone)}
                        </p>
                      ))}
                    </div>
                  </details>
                )}
              </section>

              {/* Advanced configuration */}
              <details className="rounded-lg border bg-gray-50">
                <summary className="cursor-pointer p-4 text-sm font-semibold">
                  Advanced Settings
                  <span className="ml-2 font-normal text-gray-500">
                    {readable(form.triggerMode)} · {form.dailySendLimit}/day
                  </span>
                </summary>

                <div className="space-y-4 border-t p-4">
                  {!showSenderInContent && (
                    <label className="block space-y-1 text-sm">
  <span>Email Sender</span>
  <select className={field} value={form.sender}
    onChange={e => update("sender", e.target.value)}>
    <option value="">Select sender</option>
    {senderOptions.map(row => (
      <option key={row._id} value={row._id}>
        {row.fromEmail} ({row.verificationStatus})
      </option>
    ))}
  </select>
</label>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-sm">
                      <span>Strategy Type</span>
                      <select className={field} value={form.strategyType}
                        onChange={e => update("strategyType", e.target.value)}>
                        {strategyTypes.map(type => (
                          <option key={type} value={type}>
                            {readable(type)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1 text-sm">
                      <span>Time Zone</span>
                      <input className={field} value={form.timezone}
                        onChange={e => update("timezone", e.target.value)}
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 text-sm">
                    <span>Description (optional)</span>
                    <textarea className={field}
                      maxLength={2000}
                      value={form.description}
                      onChange={e => update("description", e.target.value)}
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {form.frequency !== "once" && (
                      <label className="space-y-1 text-sm">
                        <span>Start Date (optional)</span>
                        <input className={field} type="datetime-local"
                          value={form.startAt}
                          onChange={e => update("startAt", e.target.value)}
                        />
                      </label>
                    )}

                    <label className="space-y-1 text-sm">
                      <span>End Date (optional)</span>
                      <input className={field} type="datetime-local"
                        value={form.endAt}
                        onChange={e => update("endAt", e.target.value)}
                      />
                    </label>
                  </div>

                  <p className="text-xs text-gray-500">
                    Start and end dates use your device time zone.
                    Recurring sends use the configured strategy time zone.
                  </p>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-sm">
                      <span>Trigger Mode</span>
                      <select className={field} value={form.triggerMode}
                        onChange={e => update("triggerMode", e.target.value)}>
                        <option value="manual">Manual</option>
                        <option value="automatic">Automatic</option>
                      </select>
                    </label>

                    <label className="space-y-1 text-sm">
                      <span>Daily Sending Limit</span>
                      <input className={field} type="number"
                        min={1} max={10000}
                        value={form.dailySendLimit}
                        onChange={e => update(
                          "dailySendLimit", Number(e.target.value)
                        )}
                      />
                    </label>
                  </div>

                  {form.triggerMode === "automatic" && (
                    <p className="text-xs text-amber-700">
                      Automatic execution requires an activated strategy
                      and the server worker to be enabled.
                    </p>
                  )}
                </div>
              </details>
            </div>

            <div className="flex justify-end gap-2 border-t p-4">
              <button className={btn} disabled={busy}
                onClick={() => setEditorOpen(false)}>
                Cancel
              </button>

              <button className={primary}
                disabled={
                  busy ||
                  !form.name.trim() ||
                  !form.collection ||
                  !form.template ||
                  !form.sender
                }
                onClick={save}>
                {busy ? "Please wait..." : "Save Strategy"}
              </button>
            </div>
          </div>
        </div>
      )}

      {history && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3">
          <div role="dialog" aria-modal="true" aria-label="Execution history"
            className="max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Execution History</h2>
                <p className="text-sm text-gray-500">{history.name}</p>
              </div>

              <button aria-label="Close history" onClick={() => setHistory(null)}>
                <X size={21}/>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="ss-campaign-table w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    {["Execution", "Trigger", "Mode", "Recipients", "Status"].map(label => (
                      <th key={label} className="whitespace-nowrap px-4 py-3">{label}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {historyRows.map(row => (
                    <tr key={row._id} className="border-b">
                      <td className="px-4 py-3">
                        {dateLabel(row.scheduledFor, history.timezone)}
                        {row.errorMessage && (
                          <p className="text-xs text-red-700">{row.errorMessage}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">{readable(row.triggeredBy)}</td>
                      <td className="px-4 py-3">{readable(row.executionMode)}</td>
                      <td className="px-4 py-3">{row.recipientCount}</td>
                      <td className="px-4 py-3">{readable(row.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!historyRows.length && (
              <p className="py-8 text-center text-sm text-gray-500">
                No execution records available.
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <a href={tenant ? "/dashboard/email-campaigns" : "/admin/email-campaigns"} className={btn}>
                View Email Campaigns
              </a>

              <div className="flex items-center gap-2">
                <button className={btn} disabled={historyPage <= 1}
                  onClick={() => setHistoryPage(n => n - 1)}>
                  Previous
                </button>
                <span className="px-2 text-sm">Page {historyPage} of {Math.max(1, historyPages)}</span>
                <button className={btn} disabled={historyPage >= historyPages}
                  onClick={() => setHistoryPage(n => n + 1)}>
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
