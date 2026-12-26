"use client";

import { useEffect, useState } from "react";
import {
  Plus, RefreshCw, CalendarDays,
  Play, Pause, Archive, Pencil, History, X,
} from "lucide-react";

type Item = Record<string, any>;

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

async function request<T = any>(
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
  const [organizations, setOrganizations] = useState<Item[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [strategies, setStrategies] = useState<Item[]>([]);
  const [options, setOptions] = useState<Item>({});
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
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

  const [contacts, setContacts] = useState<Item[]>([]);
  const [contactPage, setContactPage] = useState(1);
  const [contactPages, setContactPages] = useState(1);
  const [search, setSearch] = useState("");
  const [contactLoading, setContactLoading] = useState(false);

  const [history, setHistory] = useState<Item | null>(null);
  const [historyRows, setHistoryRows] = useState<Item[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPages, setHistoryPages] = useState(1);

  const base = "/email-marketing-strategies/admin/" +
    encodeURIComponent(organizationId);

  useEffect(() => {
    let active = true;

    request("/organizations").then(result => {
      if (!active) return;

      const rows = Array.isArray(result)
        ? result
        : result.organizations || result.items || result.data || [];

      const available = rows.filter(
        (row: Item) => row.status === "active"
      );

      setOrganizations(available);

      if (available.length) {
        setOrganizationId(String(available[0]._id));
      }
    }).catch(e => {
      if (active) setError(e.message);
    });

    return () => {active = false;};
  }, []);

  useEffect(() => {
    if (!organizationId) return;

    let active = true;

    setLoading(true);
    setStrategies([]);
    setOptions({});

    Promise.all([
      request(base + "?page=" + page +
        "&limit=25&includeArchived=" + includeArchived),
      request(base + "/options"),
    ]).then(([list, config]) => {
      if (!active) return;

      setStrategies(list.items || []);
      setTotalPages(Math.max(1, list.totalPages || 1));
      setOptions(config);
    }).catch(e => {
      if (active) setError(e.message);
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {active = false;};
  }, [base, organizationId, page, includeArchived, revision]);

  useEffect(() => {
    if (
      !organizationId ||
      !editorOpen ||
      form.audienceType !== "selected"
    ) return;

    let active = true;

    setContactLoading(true);
    setContacts([]);

    const timer = setTimeout(() => {
      request(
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

  useEffect(() => {
    if (!historyId || !organizationId) return;

    let active = true;

    setHistoryRows([]);

    request(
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

  function openEditor(row?: Item) {
    setError("");
    setNotice("");
    setDates([]);
    setContacts([]);
    setSearch("");
    setContactPage(1);

    if (row) {
      const next = emptyForm();

      for (const key of Object.keys(next)) {
        if (row[key] !== undefined && row[key] !== null) {
          (next as Item)[key] = row[key];
        }
      }

      next.startAt = localDate(row.startAt);
      next.endAt = localDate(row.endAt);
      next.contactIds = (row.contactIds || []).map(String);

      setForm(next);
      setEditingId(String(row._id));
    } else {
      setForm(emptyForm());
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
      const result = await request(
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

  function action(row: Item, operation: string) {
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
    .filter((template: Item) =>
      template.collectionIds?.length === 1 &&
      template.collectionIds[0] === form.collection
    );

  function nameOf(
    items: Item[] | undefined,
    id: string
  ) {
    return items?.find(
      item => String(item._id) === String(id)
    )?.name || "Unavailable";
  }

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Marketing Strategies
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Plan and automate collection-based email marketing.
          </p>
        </div>

        <button
          className={primary}
          disabled={!organizationId || busy || loading}
          onClick={() => openEditor()}
        >
          <Plus size={17}/> Create Strategy
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4">
        <select
          className={field + " max-w-sm"}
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
        </select>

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

        <button
          className={btn}
          disabled={loading || busy}
          onClick={() => setRevision(n => n + 1)}
        >
          <RefreshCw size={15}/> Refresh
        </button>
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

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {strategies.map(row => (
          <article key={row._id} className="space-y-4 rounded-xl border bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-gray-900">
                  {row.name}
                </h2>
                <p className="text-xs text-gray-500">
                  {readable(row.strategyType)}
                </p>
              </div>

              <span className="rounded-full border px-2 py-1 text-xs">
                {readable(row.status)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                ["Collection", nameOf(options.collections, row.collection)],
                ["Template", nameOf(options.templates, row.template)],
                ["Frequency", readable(row.frequency)],
                ["Execution", readable(row.executionMode)],
                ["Trigger", readable(row.triggerMode)],
                ["Campaigns generated", row.executionCount || 0],
                ["Next execution", dateLabel(row.nextExecutionAt, row.timezone)],
                ["Last execution", dateLabel(row.lastExecutionAt, row.timezone)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-gray-500">{label}</dt>
                  <dd className="break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>

            {row.lastError && (
              <p className="rounded bg-red-50 p-2 text-xs text-red-700">
                {row.lastError}
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t pt-3">
              {["draft", "paused"].includes(row.status) && (
                <>
                  <button className={btn} disabled={busy}
                    onClick={() => openEditor(row)}>
                    <Pencil size={14}/> Edit
                  </button>

                  <button className={primary} disabled={busy}
                    onClick={() => action(row, "activate")}>
                    <Play size={14}/> Activate
                  </button>

                  <button className={btn} disabled={busy}
                    onClick={() => action(row, "archive")}>
                    <Archive size={14}/> Archive
                  </button>
                </>
              )}

              {row.status === "active" && (
                <>
                  <button className={primary} disabled={busy}
                    onClick={() => action(row, "run")}>
                    <Play size={14}/> Run Now
                  </button>

                  <button className={btn} disabled={busy}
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
          </article>
        ))}
      </div>

      {loading && (
        <p className="p-5 text-center text-sm text-gray-500">
          Loading marketing strategies...
        </p>
      )}

      {!loading && !strategies.length && (
        <div className="rounded-xl border bg-white p-10 text-center">
          <CalendarDays className="mx-auto mb-3 text-gray-400" size={36}/>
          <p className="font-medium">No marketing strategies yet</p>
          <p className="mt-1 text-sm text-gray-500">
            Create a strategy using an existing dynamic email template.
          </p>
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        <button className={btn} disabled={page <= 1 || loading}
          onClick={() => setPage(n => n - 1)}>
          Previous
        </button>

        <span className="text-sm">{page} / {totalPages}</span>

        <button className={btn} disabled={page >= totalPages || loading}
          onClick={() => setPage(n => n + 1)}>
          Next
        </button>
      </div>

      {editorOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3">
          <div role="dialog" aria-modal="true" aria-label="Marketing strategy editor"
            className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">

            <div className="flex items-center justify-between border-b p-4">
              <h2 className="text-lg font-semibold">
                {editingId ? "Edit Strategy" : "Create Marketing Strategy"}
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

              <section className="space-y-3">
                <h3 className="font-semibold">Strategy Details</h3>

                <div className="grid gap-3 md:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>Strategy Name</span>
                    <input className={field} maxLength={150}
                      value={form.name}
                      onChange={e => update("name", e.target.value)}/>
                  </label>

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
                </div>

                <textarea className={field}
                  placeholder="Strategy description"
                  maxLength={2000}
                  value={form.description}
                  onChange={e => update("description", e.target.value)}/>
              </section>

              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Campaign Content</h3>

                <div className="grid gap-3 md:grid-cols-3">
                  <label className="space-y-1 text-sm">
                    <span>Product Collection</span>
                    <select className={field} value={form.collection}
                      onChange={e => update("collection", e.target.value)}>
                      <option value="">Select collection</option>
                      {(options.collections || []).map((row: Item) => (
                        <option key={row._id} value={row._id}>
                          {row.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-sm">
                    <span>Dynamic Email Template</span>
                    <select className={field} value={form.template}
                      onChange={e => update("template", e.target.value)}>
                      <option value="">Select template</option>
                      {compatibleTemplates.map((row: Item) => (
                        <option key={row._id} value={row._id}>
                          {row.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-sm">
                    <span>Email Sender</span>
                    <select className={field} value={form.sender}
                      onChange={e => update("sender", e.target.value)}>
                      <option value="">Select sender</option>
                      {(options.senders || []).map((row: Item) => (
                        <option key={row._id} value={row._id}>
                          {row.fromEmail} ({row.verificationStatus})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {form.collection && !compatibleTemplates.length && (
                  <p className="text-xs text-amber-700">
                    Create a dynamic email template linked to this collection first.
                  </p>
                )}
              </section>

              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Customer Audience</h3>

                <select className={field} value={form.audienceType}
                  onChange={e => update("audienceType", e.target.value)}>
                  <option value="selected">Selected consenting contacts</option>
                  <option value="all_consented">
                    All consenting contacts ({options.consentedCount || 0})
                  </option>
                </select>

                {form.audienceType === "selected" && (
                  <div className="space-y-3 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        {form.contactIds.length} selected
                      </span>

                      <button className={btn}
                        onClick={() => update("contactIds", [])}>
                        Clear selection
                      </button>
                    </div>

                    <input className={field}
                      placeholder="Search customer name or email"
                      value={search}
                      onChange={e => {
                        setSearch(e.target.value);
                        setContactPage(1);
                      }}/>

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

                    <div className="max-h-52 divide-y overflow-y-auto">
                      {contacts.map(row => (
                        <label key={row._id}
                          className="flex items-center gap-3 py-2 text-sm">
                          <input type="checkbox"
                            checked={form.contactIds.includes(String(row._id))}
                            onChange={e => update(
                              "contactIds",
                              e.target.checked
                                ? [...new Set([...form.contactIds, String(row._id)])].slice(0, 10000)
                                : form.contactIds.filter(id => id !== String(row._id))
                            )}/>

                          <span>{row.name || row.email}</span>
                          {row.name && (
                            <span className="text-xs text-gray-500">{row.email}</span>
                          )}
                        </label>
                      ))}

                      {contactLoading && (
                        <p className="py-3 text-sm text-gray-500">Loading contacts...</p>
                      )}

                      {!contactLoading && !contacts.length && (
                        <p className="py-3 text-sm text-gray-500">No consenting contacts found.</p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button className={btn} disabled={contactPage <= 1}
                        onClick={() => setContactPage(n => n - 1)}>
                        Previous
                      </button>
                      <span className="text-xs">{contactPage} / {contactPages}</span>
                      <button className={btn} disabled={contactPage >= contactPages}
                        onClick={() => setContactPage(n => n + 1)}>
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Marketing Schedule</h3>

                <div className="grid gap-3 md:grid-cols-3">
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

                  <label className="space-y-1 text-sm">
                    <span>Time Zone</span>
                    <input className={field} value={form.timezone}
                      onChange={e => update("timezone", e.target.value)}/>
                  </label>

                  <label className="space-y-1 text-sm">
                    <span>Recurring Send Time</span>
                    <input type="time" className={field}
                      disabled={form.frequency === "once"}
                      value={form.sendTime}
                      onChange={e => update("sendTime", e.target.value)}/>
                  </label>
                </div>

                {form.frequency === "weekly" && (
                  <div className="flex flex-wrap gap-2">
                    {weekdays.map((day, index) => (
                      <button key={day} type="button"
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
                      onChange={e => update("dayOfMonth", Number(e.target.value))}>
                      {Array.from({length: 31}, (_, i) => i + 1).map(day => (
                        <option key={day} value={day}>{day}</option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="grid gap-3 md:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>{form.frequency === "once" ? "Execution Date and Time" : "Start Date (optional)"}</span>
                    <input className={field} type="datetime-local"
                      value={form.startAt}
                      onChange={e => update("startAt", e.target.value)}/>
                  </label>

                  <label className="space-y-1 text-sm">
                    <span>End Date (optional)</span>
                    <input className={field} type="datetime-local"
                      value={form.endAt}
                      onChange={e => update("endAt", e.target.value)}/>
                  </label>
                </div>

                <p className="text-xs text-gray-500">
                  Start and end date fields use your device time zone.
                  Recurring send times use the configured strategy time zone.
                </p>

                <button className={btn} disabled={busy} onClick={preview}>
                  <CalendarDays size={15}/> Preview Schedule
                </button>

                {!!dates.length && (
                  <div className="rounded-lg border bg-gray-50 p-3">
                    <p className="mb-2 text-sm font-semibold">
                      Upcoming executions ({form.timezone})
                    </p>

                    {dates.map(date => (
                      <p key={date} className="py-1 text-sm">
                        {dateLabel(date, form.timezone)}
                      </p>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Execution Settings</h3>

                <div className="grid gap-3 md:grid-cols-3">
                  <label className="space-y-1 text-sm">
                    <span>Execution Mode</span>
                    <select className={field} value={form.executionMode}
                      onChange={e => update("executionMode", e.target.value)}>
                      <option value="dry_run">Dry Run</option>
                      <option value="live">Live Email</option>
                    </select>
                  </label>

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
                      onChange={e => update("dailySendLimit", Number(e.target.value))}/>
                  </label>
                </div>

                {form.executionMode === "live" && (
                  <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    Live execution sends real emails. Activation and manual
                    execution require confirmation.
                  </p>
                )}
              </section>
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
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-gray-50">
                  <tr>
                    {["Execution", "Trigger", "Mode", "Recipients", "Status"].map(label => (
                      <th key={label} className="p-3">{label}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {historyRows.map(row => (
                    <tr key={row._id} className="border-b">
                      <td className="p-3">
                        {dateLabel(row.scheduledFor, history.timezone)}
                        {row.errorMessage && (
                          <p className="text-xs text-red-700">{row.errorMessage}</p>
                        )}
                      </td>
                      <td className="p-3">{readable(row.triggeredBy)}</td>
                      <td className="p-3">{readable(row.executionMode)}</td>
                      <td className="p-3">{row.recipientCount}</td>
                      <td className="p-3">{readable(row.status)}</td>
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
              <a href="/admin/email-campaigns" className={btn}>
                View Email Campaigns
              </a>

              <div className="flex items-center gap-2">
                <button className={btn} disabled={historyPage <= 1}
                  onClick={() => setHistoryPage(n => n - 1)}>
                  Previous
                </button>
                <span className="text-sm">{historyPage} / {historyPages}</span>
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
