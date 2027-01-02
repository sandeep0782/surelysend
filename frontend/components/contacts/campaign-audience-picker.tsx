"use client";

import { useEffect, useState } from "react";
import { Search, Users, ChevronLeft, ChevronRight } from "lucide-react";

export type CampaignAudienceMode =
  "all" | "groups" | "individual";

type Group = {
  _id: string;
  name: string;
  description?: string;
  memberCount: number;
};

type GroupsPage = {
  items: Group[];
  total: number;
  totalPages: number;
};

const button =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50";

const primary =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50";

export function CampaignAudienceTabs({
  mode,
  onChange,
  disabled,
}: {
  mode: CampaignAudienceMode;
  onChange: (mode: CampaignAudienceMode) => void;
  disabled?: boolean;
}) {
  const options = [
    ["all", "All Contacts"],
    ["groups", "Contact Groups"],
    ["individual", "Individual Contacts"],
  ] as const;

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-gray-200">
      {options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          disabled={disabled}
          className={
            "whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors " +
            (mode === value
              ? "border-[#00A878] text-[#00A878]" : "border-transparent text-gray-500 hover:text-gray-800")
          }
          onClick={() => onChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function CampaignAudiencePicker({
  organizationId,
  mode,
  channel,
  disabled,
  onAdd,
}: {
  organizationId: string;
  mode: "all" | "groups";
  channel: "email" | "whatsapp" | "voice";
  disabled?: boolean;
  onAdd: (
    selection: "all" | "groups",
    groupIds: string[]
  ) => Promise<void>;
}) {
  const [groups, setGroups] = useState<GroupsPage | null>(null);
  const [selected, setSelected] = useState<Group[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [organizationId];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setSelected([]);
    setPage(1);
    setSearch("");
  }

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [organizationId, mode, page, search];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    if (mode === "groups") {
    setLoading(true);
    setError("");
    setGroups(null);
    }
  }
  useEffect(() => {
    if (mode !== "groups") return;

    const controller = new AbortController();

    const query = new URLSearchParams({
      page: String(page),
      limit: "25",
      search: search.trim(),
    });

    fetch(
      "/api/proxy/customer-directory/admin/" +
      encodeURIComponent(organizationId) +
      "/groups?" + query,
      {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      }
    ).then(async response => {
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load groups."
        );
      }

      if (!controller.signal.aborted) {
        setGroups(data.data as GroupsPage);
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        setError(
          error instanceof Error
            ? error.message
            : "Unable to load groups."
        );
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [organizationId, mode, page, search]);

  function toggle(group: Group) {
    setSelected(current =>
      current.some(item => item._id === group._id)
        ? current.filter(item => item._id !== group._id)
        : current.length < 100
          ? [...current, group]
          : current
    );
  }

  if (mode === "all") {
    return (
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-background p-4">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-muted p-3">
            <Users size={20} />
          </div>
          <div>
            <h3 className="text-sm font-semibold">
              All Eligible Contacts
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Add the organization&apos;s eligible {channel === "email"
                ? "email"
                : channel === "whatsapp"
                  ? "WhatsApp"
                  : "voice"} audience.
              Unsubscribed contacts are excluded automatically.
            </p>
          </div>
        </div>
        <button
          type="button"
          className={primary}
          disabled={disabled}
          onClick={() => {
            if (window.confirm(
              "Add all eligible contacts to this campaign? This will not send messages."
            )) {
              void onAdd("all", []);
            }
          }}
        >
          Add All Eligible Contacts
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">
          Select Contact Groups
        </h3>

        <button type="button"
          className={primary}
          disabled={disabled || !selected.length || loading}
          onClick={() => {
            if (window.confirm(
              `Add eligible members of ${selected.length} selected groups?`
            )) {
              void onAdd(
                "groups",
                selected.map(group => group._id)
              );
            }
          }}>
          Add Selected Groups ({selected.length})
        </button>
      </div>

      <div className="relative">
        <Search size={16}
          className="absolute left-3 top-2.5 text-muted-foreground" />
        <input
          className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm"
          placeholder="Search groups"
          maxLength={150}
          value={search}
          onChange={event => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {selected.map(group => (
            <button key={group._id} type="button"
              disabled={disabled}
              className="rounded-full bg-muted px-3 py-1 text-xs"
              onClick={() => toggle(group)}
              title="Remove group from selection">
              {group.name} ×
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="max-h-64 divide-y overflow-y-auto rounded-md border">
        {loading ? (
          <p className="p-4 text-sm text-muted-foreground">
            Loading contact groups...
          </p>
        ) : !groups?.items.length ? (
          <p className="p-4 text-sm text-muted-foreground">
            No contact groups found.
          </p>
        ) : (
          groups.items.map(group => (
            <label key={group._id}
              className="flex cursor-pointer items-center gap-3 p-3 text-sm hover:bg-muted/30">
              <input
                type="checkbox"
                disabled={disabled}
                checked={selected.some(item => item._id === group._id)}
                onChange={() => toggle(group)}
              />

              <div className="min-w-0 flex-1">
                <p className="font-medium">{group.name}</p>
                {group.description && (
                  <p className="truncate text-xs text-muted-foreground">
                    {group.description}
                  </p>
                )}
              </div>

              <span className="text-xs text-muted-foreground">
                {group.memberCount} members
              </span>
            </label>
          ))
        )}
      </div>

      {groups && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button type="button" className={button}
            disabled={page <= 1 || disabled}
            onClick={() => setPage(value => value - 1)}>
            <ChevronLeft size={14} />
          </button>

          {page} / {Math.max(1, groups.totalPages)}

          <button type="button" className={button}
            disabled={page >= groups.totalPages || disabled}
            onClick={() => setPage(value => value + 1)}>
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Members of multiple groups will be deduplicated.
        Only eligible recipients will be added.
      </p>
    </section>
  );
}
