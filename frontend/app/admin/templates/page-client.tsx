"use client";
import { useWorkspaceUser } from "@/components/organization/workspace-context";

import WhatsAppCampaignTabs from "../campaigns/whatsapp-campaign-tabs";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  whatsAppAccountApi,
  getApprovedWhatsAppTemplates,
  type WhatsAppAccount,
  type ApprovedWhatsAppTemplate,
} from "@/lib/whatsapp-account-api";
import { RefreshCw, Search } from "lucide-react";

export default function TemplatesPage() {
  const tenant = useWorkspaceUser();
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [accountId, setAccountId] = useState("");
  const [templates, setTemplates] = useState<ApprovedWhatsAppTemplate[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const task = tenant ? fetch("/api/proxy/organization-inbox/accounts",{credentials:"same-origin",cache:"no-store"}).then(async response=>{
      const data=await response.json();
      if(!response.ok) throw new Error(data.message || "Unable to load accounts.");
      return data as {accounts:WhatsAppAccount[]};
    }) : whatsAppAccountApi.list();
    task.then((result: { accounts: WhatsAppAccount[] }) => {
      if (!active) return;
      const connected = result.accounts.filter(account => account.status === "connected" && account.isActive);
      setAccounts(connected);
      setAccountId(previous => connected.some(account => account._id === previous) ? previous : connected[0]?._id || "");
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : "Unable to load accounts");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tenant]);

  const [accountScope, setAccountScope] = useState<readonly unknown[] | null>(null);
  const scope = [tenant, accountId];
  if (accountScope === null || scope.some((value,index) => !Object.is(value, accountScope[index]))) {
    setAccountScope(scope);
    setTemplates([]);
    setSelected(null);
    setError("");
    setLoading(Boolean(accountId) || accountScope === null);
    if (accountScope !== null && accountScope[0] !== tenant) {
      setAccounts([]);
      setAccountId("");
      setLoading(true);
    }
  }
  const fetchTemplates = useCallback((active: () => boolean = () => true) => {
    if (!accountId) return Promise.resolve();
    return getApprovedWhatsAppTemplates(accountId).then((result: Awaited<ReturnType<typeof getApprovedWhatsAppTemplates>>) => {
      if (active()) setTemplates(result.templates);
    }).catch((err: unknown) => {
      if (active()) setError(err instanceof Error ? err.message : "Unable to load templates");
    }).finally(() => { if (active()) setLoading(false); });
  }, [accountId]);

  function loadTemplates() {
    if (!accountId) return;
    setLoading(true);
    setError("");
    setTemplates([]);
    setSelected(null);
    return fetchTemplates();
  }
  useEffect(() => {
    let active = true;
    void fetchTemplates(() => active);
    return () => { active = false; };
  }, [fetchTemplates]);

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();

    return templates.filter((template) =>
      [template.name, template.language, template.category]
        .some((value) => value.toLowerCase().includes(term))
    );
  }, [templates, search]);

  return (
    <div className="space-y-5 ss-admin-page">
      <WhatsAppCampaignTabs
  organizationMode={!!tenant}
  active="templates"
  actions={
<button
          type="button"
          onClick={() => void loadTemplates()}
          disabled={loading || !accountId}
          className="flex items-center gap-2 rounded-md border px-4 py-2 text-sm disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh Templates
        </button>
  }
/>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-medium">
            WhatsApp Account
          </label>
          <select
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            className="w-full rounded-md border bg-background p-3"
          >
            {accounts.length === 0 && (
              <option value="">No connected accounts</option>
            )}
            {accounts.map((account) => (
              <option key={account._id} value={account._id}>
                {account.name} ({account.displayPhoneNumber})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium">
            Search Templates
          </label>
          <div className="flex items-center gap-2 rounded-md border px-3">
            <Search size={17} className="text-gray-500" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, language, category..."
              className="w-full bg-transparent py-3 outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-300 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      <p className="text-sm text-gray-500">
        {loading ? "Loading..." : `${filtered.length} approved templates`}
      </p>

      <div className="space-y-3">
        {filtered.map((template) => {
          const expanded = selected === template.id;
          const body = template.components.find(
            (component) => component.type === "BODY"
          );
          const header = template.components.find(
            (component) => component.type === "HEADER"
          );
          const footer = template.components.find(
            (component) => component.type === "FOOTER"
          );
          const buttons = template.components.find(
            (component) => component.type === "BUTTONS"
          );

          return (
            <div key={template.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{template.name}</h2>
                  <p className="text-sm text-gray-500">
                    {template.language} · {template.category} · {template.status}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelected(expanded ? null : template.id)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  {expanded ? "Hide Preview" : "View Preview"}
                </button>
              </div>

              {expanded && (
                <div className="mt-4 rounded-lg bg-emerald-50 p-4 text-sm text-gray-900">
                  {header?.text && (
                    <p className="mb-3 whitespace-pre-wrap font-semibold">
                      {header.text}
                    </p>
                  )}

                  {header?.format && header.format !== "TEXT" && (
                    <p className="mb-3 text-xs text-gray-500">
                      Header type: {header.format}
                    </p>
                  )}

                  <p className="whitespace-pre-wrap">
                    {body?.text || "No message body"}
                  </p>

                  {footer?.text && (
                    <p className="mt-3 text-xs text-gray-500">
                      {footer.text}
                    </p>
                  )}

                  {buttons?.buttons?.map((button, index) => (
                    <div
                      key={index}
                      className="mt-2 rounded-md border bg-white p-2 text-center text-blue-600"
                    >
                      {button.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {!loading && !error && filtered.length === 0 && (
          <p className="rounded-lg border p-6 text-center text-gray-500">
            No approved templates found.
          </p>
        )}
      </div>
    </div>
  );
}
