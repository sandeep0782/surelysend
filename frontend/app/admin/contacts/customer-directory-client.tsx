"use client";
import { useWorkspaceUser } from "@/components/organization/workspace-context";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Users, Plus, Search, RefreshCw, Pencil,
  Archive, RotateCcw, Trash2, ChevronLeft, ChevronRight,
  AlertTriangle,
} from "lucide-react";
import {
  organizationApi,
  type Organization,
} from "@/lib/organization-api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from "@/components/ui/dialog";

type PageData<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type Group = {
  organizationId?: string;
  organizationName?: string;
  _id: string;
  name: string;
  description?: string;
  color?: string;
  status: "active" | "archived";
  memberCount: number;
};

type Customer = {
  organizationId?: string;
  organizationName?: string;
  _id: string;
  name?: string;
  phoneNumber?: string;
  email?: string;
  masterEmail?: string;
  audienceEmail?: string;
  city?: string;
  state?: string;
  reviewRequired: boolean;
  suppression?: {
    whatsapp: boolean;
    email: boolean;
    voice: boolean;
  };
  permissions: Record<string, unknown>;
  groups: Array<{
    _id: string;
    name: string;
    color?: string;
  }>;
};

type Member = {
  membershipId: string;
  identityId: string;
  name?: string;
  email?: string;
  reviewRequired?: boolean;
};

type SyncResult = {
  processed: number;
  reviewRequired: number;
  done: boolean;
  nextCursor?: string | null;
};

const input = "h-9 w-full rounded-md border bg-background px-3 text-sm";
const button = "inline-flex h-9 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50";
const primary = button + " bg-primary text-primary-foreground hover:bg-primary/90 border-primary";
const cell = "px-4 py-3 align-middle";

function message(error: unknown) {
  return error instanceof Error ? error.message : "Request failed.";
}

async function request<T>(
  org: string,
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(
    "/api/proxy/customer-directory" +
    (org ? "/admin/" + encodeURIComponent(org) : "/global") + path,
    {
      method,
      cache: "no-store",
      credentials: "same-origin",
      signal,
      headers: {
        Accept: "application/json",
        ...(method !== "GET" ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }
  );

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.success) {
    throw new Error(data?.message || "Unable to complete request.");
  }

  return data.data as T;
}

function usePage<T>(org: string, path: string, revision: number) {
  const key = org + path + revision;
  const [state, setState] = useState<{
    key: string;
    data: PageData<T> | null;
    error: string;
  }>({ key: "", data: null, error: "" });

  useEffect(() => {
    const controller = new AbortController();

    request<PageData<T>>(org, path, "GET", undefined, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({ key, data, error: "" });
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setState({ key, data: null, error: message(error) });
        }
      });

    return () => controller.abort();
  }, [org, path, revision, key]);

  return {
    data: state.key === key ? state.data : null,
    error: state.key === key ? state.error : "",
    loading: state.key !== key,
  };
}

function Pager({ page, totalPages, total, onChange }: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
      <span className="text-muted-foreground">{total} records</span>
      <div className="flex items-center gap-2">
        <button className={button} disabled={page <= 1}
          onClick={() => onChange(page - 1)}>
          <ChevronLeft size={15} /> Previous
        </button>
        <span>{page} / {Math.max(1, totalPages)}</span>
        <button className={button} disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}>
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

function PermissionStatus({ value, suppressed = false }: {
  value: boolean;
  suppressed?: boolean;
}) {
  if (suppressed) {
    return (
      <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-700">
        Unsubscribed
      </span>
    );
  }

  return value ? (
    <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
      Permission flag recorded
    </span>
  ) : (
    <span className="text-xs text-muted-foreground">Not recorded</span>
  );
}

function GroupMembers({ org, group, revision, busy, onRemove }: {
  org: string;
  group: Group;
  revision: number;
  busy: boolean;
  onRemove: (identityId: string) => void;
}) {
  const [page, setPage] = useState(1);

  const result = usePage<Member>(
    org,
    "/groups/" + group._id + "/members?page=" + page + "&limit=25",
    revision
  );

  return (
    <div className="overflow-hidden rounded-lg border">
      {result.error && <p className="p-4 text-sm text-red-600">{result.error}</p>}
      {result.loading ? (
        <p className="p-6 text-center text-sm">Loading members...</p>
      ) : !result.error && !result.data?.items.length ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          No members on this page.
        </p>
      ) : (
        <div className="divide-y">
          {result.data?.items.map(member => (
            <div key={member.membershipId} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {member.name || member.email || "Customer"}
                </p>
                <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                {member.reviewRequired && (
                  <p className="text-xs text-amber-700">Review required</p>
                )}
              </div>
              {group.status === "active" && (
                <button type="button" className={button}
                  disabled={busy}
                  onClick={() => onRemove(member.identityId)}
                  title="Remove from group">
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {result.data && (
        <Pager page={page} totalPages={result.data.totalPages}
          total={result.data.total} onChange={setPage} />
      )}
    </div>
  );
}

function Directory({ org, organizations }: {
  org: string;
  organizations: Organization[];
}) {
  const tenant = useWorkspaceUser();
  const canWrite = !tenant || tenant.role !== "viewer";
  function organizationFor(row: { organizationId?: string }) {
    return row.organizationId || org;
  }

  function organizationName(row: {
    organizationId?: string;
    organizationName?: string;
  }) {
    return row.organizationName ||
      organizations.find(item =>
        item._id === organizationFor(row)
      )?.name || "—";
  }

  const [tab, setTab] = useState<"customers" | "groups" | "unsubscribed">("customers");
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [page, setPage] = useState(1);
  const [groupPage, setGroupPage] = useState(1);
  const [groupSearch, setGroupSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [revision, setRevision] = useState(0);
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupError, setGroupError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Group | "new" | null>(null);
  const [groupName, setGroupName] = useState("");
  const [description, setDescription] = useState("");
  const [editorOrg, setEditorOrg] = useState("");
  const [viewMembers, setViewMembers] = useState<Group | null>(null);
  const syncController = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => syncController.current?.abort();
  }, []);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [org, revision];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    setGroupError("");
  }
  useEffect(() => {
    const controller = new AbortController();

    async function loadGroups() {
      const all: Group[] = [];
      let current = 1;

      while (!controller.signal.aborted) {
        const data = await request<PageData<Group>>(
          org, "/groups?page=" + current + "&limit=25",
          "GET", undefined, controller.signal
        );

        all.push(...data.items);

        if (current >= data.totalPages) break;
        current++;
      }

      if (!controller.signal.aborted) {
        setGroups(all.filter(group => group.status === "active"));
      }
    }

    loadGroups().catch(error => {
      if (!controller.signal.aborted) {
        setGroupError(message(error));
      }
    });

    return () => controller.abort();
  }, [org, revision]);

  const customers = usePage<Customer>(
    org,
    "/customers?" + new URLSearchParams({
      page: String(page),
      limit: "25",
      search: search.trim(),
      ...(groupFilter ? { groupId: groupFilter } : {}),
    }).toString(),
    revision
  );

  const groupList = usePage<Group>(
    org,
    "/groups?" + new URLSearchParams({
      page: String(groupPage),
      limit: "25",
      search: groupSearch.trim(),
      includeArchived: String(showArchived),
    }).toString(),
    revision
  );

  function refresh() {
    setSelected([]);
    setRevision(value => value + 1);
  }

  async function mutate(
    path: string,
    method: string,
    body: unknown,
    success: string,
    targetOrg: string = org
  ) {
    if (!targetOrg) {
      setError("Select an organization first.");
      return false;
    }
    if (busy || syncing) return false;
    setBusy(true);
    setError("");
    setNotice("");

    try {
      await request(targetOrg, path, method, body);
      setNotice(success);
      refresh();
      return true;
    } catch (error) {
      setError(message(error));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sync() {
    if (syncing || busy) return;

    const targets = org
      ? [org]
      : organizations.map(item => item._id);

    if (!targets.length) return;

    if (targets.length > 1 &&
      !window.confirm("Synchronize contacts from all active organizations?")) {
      return;
    }

    const controller = new AbortController();
    syncController.current = controller;
    setSyncing(true);
    setError("");
    setNotice("");

    let processed = 0;
    let review = 0;

    try {
      for (const targetOrg of targets) {
      if (controller.signal.aborted) break;

      for (const source of ["shared", "audience"] as const) {
        let cursor: string | undefined;

        while (!controller.signal.aborted) {
          const data = await request<SyncResult>(
            targetOrg, "/customers/sync", "POST",
            { source, limit: 25, ...(cursor ? { cursor } : {}) },
            controller.signal
          );

          processed += data.processed;
          review += data.reviewRequired;

          setNotice(
            `${processed} source records processed. ${review} require review.`
          );

          if (data.done) break;

          if (!data.nextCursor || data.nextCursor === cursor) {
            throw new Error("Synchronization cursor did not advance.");
          }

          cursor = data.nextCursor;
        }
      }
      }

      if (!controller.signal.aborted) {
        setNotice(
          `Synchronization completed. ${processed} source records processed; ${review} require review.`
        );
      }
    } catch (error) {
      if (!controller.signal.aborted) setError(message(error));
    } finally {
      if (!controller.signal.aborted) {
        setSyncing(false);
        refresh();
      }
      syncController.current = null;
    }
  }

  function openEditor(group: Group | "new") {
    setError("");
    setEditorOrg(group === "new"
      ? org || (organizations.length === 1 ? organizations[0]._id : "")
      : organizationFor(group));

    setGroupName(group === "new" ? "" : group.name);
    setDescription(group === "new" ? "" : group.description || "");
    setEditor(group);
  }

  async function saveGroup() {
    if (!editor || !groupName.trim() || !editorOrg) return;

    const creating = editor === "new";

    const saved = await mutate(
      creating ? "/groups" : "/groups/" + editor._id,
      creating ? "POST" : "PATCH",
      { name: groupName.trim(), description: description.trim() },
      creating ? "Group created." : "Group updated.",
      editorOrg
    );

    if (saved) setEditor(null);
  }

  function toggle(id: string) {
    setSelected(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id]
    );
  }

  const rows = customers.data?.items || [];
  const selectable = rows.filter(customer => !customer.reviewRequired);
  const locked = busy || syncing || !canWrite;

  const selectedGroup = groups.find(group =>
    group._id === destination
  );

  const selectedRows = rows.filter(customer =>
    selected.includes(customer._id)
  );

  const selectedOrganization =
    selectedRows.length === selected.length &&
    selectedRows.length > 0 &&
    selectedRows.every(customer =>
      organizationFor(customer) === organizationFor(selectedRows[0])
    )
      ? organizationFor(selectedRows[0])
      : "";

  const canAssign = Boolean(
    selectedGroup &&
    selectedOrganization &&
    organizationFor(selectedGroup) === selectedOrganization
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200">
        <div className="ss-contact-tabs flex flex-wrap items-center gap-1">
          <button className={"border-b-2 px-4 py-3 text-sm font-medium " +
              (tab === "customers" ? "border-[#00A878] text-[#00A878]" : "border-transparent text-gray-500 hover:text-gray-800")}
            aria-pressed={tab === "customers"}
            onClick={() => setTab("customers")}>
            All Contacts
          </button>
          <button className={"border-b-2 px-4 py-3 text-sm font-medium " +
              (tab === "groups" ? "border-[#00A878] text-[#00A878]" : "border-transparent text-gray-500 hover:text-gray-800")}
            aria-pressed={tab === "groups"}
            onClick={() => setTab("groups")}>
            Groups
          </button>
          <button className={"border-b-2 px-4 py-3 text-sm font-medium " +
              (tab === "unsubscribed" ? "border-[#00A878] text-[#00A878]" : "border-transparent text-gray-500 hover:text-gray-800")}
            aria-pressed={tab === "unsubscribed"}
            onClick={() => setTab("unsubscribed")}>
            Unsubscribed
          </button>
        </div>

        {tab === "customers" ? (
          <button className={button} onClick={() => void sync()} disabled={locked}>
            <RefreshCw size={15} className={syncing ? "animate-spin" : ""} />
            {syncing ? "Synchronizing..." : "Sync Contacts"}
          </button>
        ) : tab === "groups" ? (
          <button className={primary} disabled={locked}
            onClick={() => openEditor("new")}>
            <Plus size={16} /> Create Group
          </button>
        ) : null}
      </div>

      {notice && (
        <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {(error || groupError) && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error || groupError}
        </div>
      )}

      {tab === "unsubscribed" ? (
        <PreferencePanel org={org} revision={revision}
          organizations={organizations} onSaved={refresh} />
      ) : tab === "customers" ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search size={16} className="absolute left-3 top-2.5 text-muted-foreground" />
              <input className={input + " pl-9"}
                aria-label="Search customers"
                placeholder="Search name, phone or email"
                maxLength={150}
                value={search}
                onChange={event => {
                  setSearch(event.target.value);
                  setPage(1);
                  setSelected([]);
                }} />
            </div>

            <select className={input + " max-w-[250px]"}
              aria-label="Filter by group"
              value={groupFilter}
              onChange={event => {
                setGroupFilter(event.target.value);
                setPage(1);
                setSelected([]);
              }}>
              <option value="">All Groups</option>
              {groups.map(group => (
                <option key={group._id} value={group._id}>
                    {group.name}{organizations.length > 1
                      ? " — " + organizationName(group) : ""}
                  </option>
              ))}
            </select>
          </div>

          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 p-3">
              <span className="text-sm font-medium">{selected.length} selected</span>
              <select className={input + " max-w-[240px]"}
                value={destination}
                onChange={event => setDestination(event.target.value)}
                aria-label="Destination group">
                <option value="">Select group</option>
                {groups.map(group => (
                  <option key={group._id} value={group._id}>
                    {group.name}{organizations.length > 1
                      ? " — " + organizationName(group) : ""}
                  </option>
                ))}
              </select>
              <button className={primary}
                disabled={locked || !canAssign || customers.loading}
                onClick={() => void mutate(
                  "/groups/" + destination + "/members",
                  "POST", { identityIds: selected },
                  "Customers added to group.",
                  selectedOrganization
                )}>
                Add to Group
              </button>
              <button className={button} onClick={() => setSelected([])}>
                Clear
              </button>
              {!selectedOrganization && (
                <span className="text-xs text-amber-700">
                  Select customers from one organization to assign a group.
                </span>
              )}
              {selectedOrganization && destination && !canAssign && (
                <span className="text-xs text-amber-700">
                  Choose a group belonging to the selected customers&apos; organization.
                </span>
              )}
            </div>
          )}

          <div className="overflow-hidden rounded-lg border">
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className={cell}>
                      <input type="checkbox"
                        aria-label="Select available customers on this page"
                        disabled={!selectable.length || locked}
                        checked={selectable.length > 0 &&
                          selectable.every(row => selected.includes(row._id))}
                        onChange={event => setSelected(
                          event.target.checked ? selectable.map(row => row._id) : []
                        )} />
                    </th>
                    {["Customer", "Organization", "Phone", "Email", "WhatsApp",
                      "Email status", "Voice", "Groups"].map(label => (
                      <th key={label} className={cell + " font-medium"}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {customers.loading || customers.error || !rows.length ? (
                    <tr>
                      <td colSpan={9} className="p-10 text-center text-muted-foreground">
                        {customers.loading ? "Loading customers..."
                          : customers.error || (search || groupFilter
                            ? "No matching customers."
                            : "No customers found. Use Sync Contacts to synchronize existing records.")}
                      </td>
                    </tr>
                  ) : rows.map(customer => (
                    <tr key={customer._id} className="hover:bg-muted/20">
                      <td className={cell}>
                        <input type="checkbox"
                          aria-label={"Select " + (customer.name || "customer")}
                          disabled={customer.reviewRequired || locked}
                          checked={selected.includes(customer._id)}
                          onChange={() => toggle(customer._id)} />
                      </td>
                      <td className={cell}>
                        <p className="font-medium">{customer.name || "Unnamed customer"}</p>
                        <p className="text-xs text-muted-foreground">
                          {[customer.city, customer.state].filter(Boolean).join(", ")}
                        </p>
                        {customer.reviewRequired && (
                          <span className="mt-1 inline-flex items-center gap-1 text-xs text-amber-700">
                            <AlertTriangle size={12} /> Review required
                          </span>
                        )}
                      </td>
                      <td className={cell}>
                        <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium">
                          {organizationName(customer)}
                        </span>
                      </td>
 <td className={cell}>{customer.phoneNumber || "—"}</td>
                      <td className={cell}>
                        {customer.email || customer.masterEmail || customer.audienceEmail || "—"}
                        {customer.masterEmail && customer.audienceEmail &&
                          customer.masterEmail !== customer.audienceEmail && (
                            <p className="mt-1 text-xs text-amber-700">{customer.audienceEmail}</p>
                          )}
                      </td>
                      <td className={cell}>
                        <PermissionStatus value={readRecordedPermission(customer.permissions, "whatsappOptedIn")}
                          suppressed={customer.suppression?.whatsapp} />
                      </td>
                      <td className={cell}>
                        <PermissionStatus value={
                          readRecordedPermission(customer.permissions, "masterEmailOptedIn") ||
                          readRecordedPermission(customer.permissions, "audienceEmailOptedIn")
                        } suppressed={customer.suppression?.email} />
                      </td>
                      <td className={cell}>
                        <PermissionStatus value={false}
                          suppressed={customer.suppression?.voice} />
                      </td>
                      <td className={cell}>
                        <div className="flex max-w-[240px] flex-wrap gap-1">
                          {customer.groups.map(group => (
                            <span key={group._id}
                              className="rounded-full border bg-muted/50 px-2 py-1 text-xs">
                              {group.name}
                            </span>
                          ))}
                          {!customer.groups.length && "—"}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {customers.data && (
              <Pager page={page} totalPages={customers.data.totalPages}
                total={customers.data.total}
                onChange={value => {
                  setPage(value);
                  setSelected([]);
                }} />
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Messaging permission and unsubscribe status are shown separately.
            Final delivery checks and suppression rules still apply.
          </p>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <input className={input + " max-w-sm"}
              placeholder="Search groups"
              maxLength={150}
              value={groupSearch}
              onChange={event => {
                setGroupSearch(event.target.value);
                setGroupPage(1);
              }} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={showArchived}
                onChange={event => {
                  setShowArchived(event.target.checked);
                  setGroupPage(1);
                }} />
              Include archived
            </label>
          </div>

          <div className="overflow-hidden rounded-lg border">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    {["Group Name", "Organization", "Members", "Status", "Actions"].map(label => (
                      <th key={label} className={cell + " font-medium"}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {groupList.loading || groupList.error || !groupList.data?.items.length ? (
                    <tr>
                      <td colSpan={5} className="p-10 text-center text-muted-foreground">
                        {groupList.loading ? "Loading groups..."
                          : groupList.error || "No contact groups found."}
                      </td>
                    </tr>
                  ) : groupList.data.items.map(group => (
                    <tr key={group._id}>
                      <td className={cell}>
                        <p className="font-medium">{group.name}</p>
                        <p className="text-xs text-muted-foreground">{group.description}</p>
                      </td>
                      <td className={cell}>{organizationName(group)}</td>
                      <td className={cell}>
                        <button className="font-medium text-primary hover:underline"
                          onClick={() => setViewMembers(group)}>
                          {group.memberCount} members
                        </button>
                      </td>
                      <td className={cell}>
                        <span className={"rounded-full px-2 py-1 text-xs capitalize " +
                          (group.status === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-muted text-muted-foreground")}>
                          {group.status}
                        </span>
                      </td>
                      <td className={cell}>
                        <div className="flex flex-wrap gap-2">
                          {group.status === "active" ? (
                            <>
                              <button className={button} disabled={busy || syncing}
                                onClick={() => {
                                  setTab("customers");
                                  setGroupFilter(group._id);
                                  setSearch("");
                                  setPage(1);
                                  setSelected([]);
                                }}>
                                <Users size={14} /> View
                              </button>
                              <button className={button} disabled={locked}
                                title="Edit group" onClick={() => openEditor(group)}>
                                <Pencil size={14} />
                              </button>
                              <button className={button} disabled={locked}
                                title="Archive group"
                                onClick={async () => {
                                  if (!window.confirm("Archive this group? Customer records will be retained.")) return;
                                  const saved = await mutate(
                                    "/groups/" + group._id + "/archive",
                                    "POST", {}, "Group archived.",
                                    organizationFor(group)
                                  );
                                  if (saved && groupFilter === group._id) {
                                    setGroupFilter("");
                                    setPage(1);
                                  }
                                  if (saved && destination === group._id) {
                                    setDestination("");
                                  }
                                }}>
                                <Archive size={14} />
                              </button>
                            </>
                          ) : (
                            <button className={button} disabled={locked}
                              onClick={() => void mutate(
                                "/groups/" + group._id + "/restore",
                                "POST", {}, "Group restored.",
                                organizationFor(group)
                              )}>
                              <RotateCcw size={14} /> Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {groupList.data && (
              <Pager page={groupPage} totalPages={groupList.data.totalPages}
                total={groupList.data.total} onChange={setGroupPage} />
            )}
          </div>
        </>
      )}

      <Dialog open={editor !== null}
        onOpenChange={open => { if (!open && !busy) setEditor(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editor === "new" ? "Create Group" : "Edit Group"}</DialogTitle>
            <DialogDescription>
              Organize customers for future campaign selection.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {editor === "new" && organizations.length > 1 && (
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Organization</span>
                <select className={input} value={editorOrg}
                  onChange={event => setEditorOrg(event.target.value)}>
                  <option value="">Select organization</option>
                  {organizations.map(item => (
                    <option key={item._id} value={item._id}>{item.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Group name</span>
              <input className={input} value={groupName}
                maxLength={100}
                placeholder="e.g. VIP Customers"
                onChange={event => setGroupName(event.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Description (optional)</span>
              <textarea className="min-h-20 w-full rounded-md border bg-background p-3 text-sm"
                value={description} maxLength={1000}
                onChange={event => setDescription(event.target.value)} />
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
          <DialogFooter>
            <button className={button} disabled={busy}
              onClick={() => setEditor(null)}>Cancel</button>
            <button className={primary} disabled={locked || !groupName.trim() || !editorOrg}
              onClick={() => void saveGroup()}>
              {busy ? "Saving..." : "Save Group"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={viewMembers !== null}
        onOpenChange={open => { if (!open && !busy) setViewMembers(null); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{viewMembers?.name}</DialogTitle>
            <DialogDescription>Group members</DialogDescription>
          </DialogHeader>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {viewMembers && (
            <GroupMembers key={viewMembers._id}
              org={organizationFor(viewMembers)}
              group={viewMembers} revision={revision} busy={locked}
              onRemove={identityId => {
                if (!window.confirm("Remove this customer from the group?")) return;
                void mutate(
                  "/groups/" + viewMembers._id + "/members",
                  "DELETE", { identityIds: [identityId] },
                  "Customer removed from group.",
                  organizationFor(viewMembers)
                );
              }} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

type SuppressionRow = {
  organizationId?: string;
  organizationName?: string;
  _id: string;
  address: string;
  channel: "email" | "whatsapp" | "voice";
  reason: string;
  source?: string;
  suppressedAt: string;
};

type ReviewRow = {
  organizationId?: string;
  organizationName?: string;
  _id: string;
  address: string;
  channel: string;
  reason: string;
  requestedScope: string;
  appliedChannels?: string[];
  unresolvedChannels?: string[];
  createdAt: string;
};

function channelName(value: string) {
  return value === "whatsapp" ? "WhatsApp"
    : value === "email" ? "Email"
    : value === "voice" ? "Voice"
    : value;
}

function preferenceDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "—" :
    date.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });
}

function PreferencePanel({ org, revision, organizations, onSaved }: {
  org: string;
  organizations: Organization[];
  revision: number;
  onSaved: () => void;
}) {
  const tenant = useWorkspaceUser();
  const [view, setView] = useState<"list" | "reviews">("list");
  const [manualOrg, setManualOrg] = useState(
    org || (organizations.length === 1 ? organizations[0]._id : "")
  );
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [channel, setChannel] =
    useState<"email" | "whatsapp" | "voice">("whatsapp");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const result = usePage<SuppressionRow | ReviewRow>(
    org,
    (view === "list"
      ? "/preferences/suppressions?"
      : "/preferences/reviews?") +
    new URLSearchParams({
      page: String(page),
      limit: "25",
      search: search.trim(),
      ...(view === "list" && filter
        ? { channel: filter }
        : {}),
    }).toString(),
    revision
  );

  async function suppress() {
    if (saving || !address.trim() || !manualOrg) return;

    const valid = channel === "email"
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.trim())
      : /^\+?[1-9]\d{7,14}$/.test(address.trim());

    if (!valid) {
      setError("Enter a valid email address or phone number with country code.");
      return;
    }

    if (!window.confirm(
      "Stop future " + channelName(channel) +
      " marketing for this contact?"
    )) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await request(manualOrg, "/preferences/suppress", "POST", {
        channel,
        address: address.trim(),
      });

      setOpen(false);
      setAddress("");
      setNotice("Communication preference updated.");
      setView("list");
      setPage(1);
      setFilter("");
      setSearch("");
      onSaved();
    } catch (error) {
      setError(message(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button className={button +
            (view === "list" ? " bg-muted" : "")}
            onClick={() => {
              setView("list");
              setPage(1);
            }}>
            Unsubscribed contacts
          </button>

          <button className={button +
            (view === "reviews" ? " bg-muted" : "")}
            onClick={() => {
              setView("reviews");
              setPage(1);
            }}>
            <AlertTriangle size={14} /> Needs review
          </button>
        </div>

        <button className={primary} disabled={tenant?.role === "viewer"} onClick={() => {
          setError("");
          setAddress("");
          setOpen(true);
        }}>
          <Plus size={15} /> Unsubscribe Contact
        </button>
      </div>

      {notice && (
        <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <input className={input + " max-w-sm"}
          placeholder="Search phone or email"
          value={search}
          maxLength={150}
          onChange={event => {
            setSearch(event.target.value);
            setPage(1);
          }} />

        {view === "list" && (
          <select className={input + " max-w-[210px]"}
            value={filter}
            onChange={event => {
              setFilter(event.target.value);
              setPage(1);
            }}>
            <option value="">All channels</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
            <option value="voice">Voice</option>
          </select>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                {["Contact", "Organization", "Channel",
                  view === "list" ? "Source / Reason" : "Review reason",
                  "Date (IST)", "Status"].map(label => (
                  <th key={label} className={cell + " font-medium"}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {result.loading || result.error || !result.data?.items.length ? (
                <tr>
                  <td colSpan={6}
                    className="p-10 text-center text-muted-foreground">
                    {result.loading ? "Loading..."
                      : result.error || "No records found."}
                  </td>
                </tr>
              ) : result.data.items.map(row => (
                <tr key={row.channel + ":" + row._id}>
                  <td className={cell + " font-medium"}>{row.address}</td>
                  <td className={cell}>
                    {row.organizationName ||
                      organizations.find(item =>
                        item._id === (row.organizationId || org)
                      )?.name || "—"}
                  </td>
                  <td className={cell}>{channelName(row.channel)}</td>
                  <td className={cell}>
                    {"suppressedAt" in row && row.source && (
                      <p className="capitalize">{row.source.replace(/_/g, " ")}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {row.reason.replace(/_/g, " ")}
                    </p>

                    {"unresolvedChannels" in row &&
                      Boolean(row.unresolvedChannels?.length) && (
                        <p className="text-xs text-amber-700">
                          Unresolved: {row.unresolvedChannels?.map(channelName).join(", ")}
                        </p>
                    )}
                  </td>
                  <td className={cell}>
                    {preferenceDate("suppressedAt" in row
                      ? row.suppressedAt
                      : row.createdAt)}
                  </td>
                  <td className={cell}>
                    {"suppressedAt" in row ? (
                      <PermissionStatus value={false} suppressed />
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-800">
                        Review required
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {result.data && (
          <Pager page={page}
            totalPages={result.data.totalPages}
            total={result.data.total}
            onChange={setPage} />
        )}
      </div>

      <Dialog open={open} onOpenChange={value => {
        if (!saving) setOpen(value);
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Unsubscribe Contact</DialogTitle>
            <DialogDescription>
              Stop future marketing on the selected channel without deleting the customer.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <label className="block space-y-1 text-sm">
              {organizations.length > 1 && (
                <>
                  <span className="font-medium">Organization</span>
                  <select className={input} value={manualOrg}
                    onChange={event => setManualOrg(event.target.value)}>
                    <option value="">Select organization</option>
                    {organizations.map(item => (
                      <option key={item._id} value={item._id}>{item.name}</option>
                    ))}
                  </select>
                </>
              )}
              <span className="block font-medium">Channel</span>
              <select className={input} value={channel}
                onChange={event => {
                  setChannel(event.target.value as typeof channel);
                  setAddress("");
                }}>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
                <option value="voice">Voice</option>
              </select>
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">
                {channel === "email" ? "Email address" : "Phone number"}
              </span>
              <input className={input} value={address}
                maxLength={254}
                placeholder={channel === "email"
                  ? "customer@example.com"
                  : "Country code + phone number"}
                onChange={event => setAddress(event.target.value)}
              />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>

          <DialogFooter>
            <button className={button} disabled={saving}
              onClick={() => setOpen(false)}>Cancel</button>

            <button className={primary}
              disabled={saving || !address.trim() || !manualOrg}
              onClick={() => void suppress()}>
              {saving ? "Saving..." : "Confirm Unsubscribe"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CustomerDirectoryClient() {
  const tenant = useWorkspaceUser();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [org, setOrg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs4 = [tenant];
  const [previousResetInputs4, setPreviousResetInputs4] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs4 === null || resetInputs4.some((value, index) => !Object.is(value, previousResetInputs4[index]))) {
    setPreviousResetInputs4(resetInputs4);
    if (tenant) { setOrganizations([tenant.organization]); setOrg(tenant.organization._id); setLoading(false); }
  }
  useEffect(() => {
    let cancelled = false;

    if (tenant) {    return; }
    organizationApi.list().then(data => {
      if (cancelled) return;

      setOrganizations(
        data.filter(item => item.status === "active")
      );
    }).catch(error => {
      if (!cancelled) setError(message(error));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  }, [tenant]);

  return (
    <div className="w-full space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
<h1 className="text-2xl font-semibold tracking-tight">
          Contacts
        </h1>
<p className="mt-1 text-sm text-gray-500">Manage customer contacts, contact groups and communication preferences across WhatsApp, Email and Voice.</p>
</div>

        <div className="flex flex-wrap items-center gap-2">
          {organizations.length > 1 && (
            <select className={input + " w-auto max-w-[220px]"}
              aria-label="Filter by organization"
              value={org}
              onChange={event => setOrg(event.target.value)}>
              <option value="">All Organizations</option>
              {organizations.map(item => (
                <option key={item._id} value={item._id}>{item.name}</option>
              ))}
            </select>
          )}

          <Link href={tenant ? "/dashboard/contacts/manage" : "/admin/contacts/manage"} className={primary}>
            <Plus size={16} /> {tenant?.role === "viewer" ? "View source contacts" : "Add / Import Contacts"}
          </Link>

          <Link href={tenant ? "/dashboard/email-campaigns?tab=contacts" : "/admin/contacts/manage/email"} className={button}>
            {tenant?.role === "viewer" ? "Email Campaigns" : "Email-only Contacts"}
          </Link>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">
          Loading contacts...
        </p>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : organizations.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No active organizations found.
        </p>
      ) : (
        <Directory key={org || "all"}
          org={org === "" && organizations.length === 1
            ? organizations[0]._id : org}
          organizations={organizations}
        />
      )}
    </div>
  );
}

function readRecordedPermission(
  value: unknown,
  key: string
): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as Record<string, unknown>)[key] === true
  );
}
