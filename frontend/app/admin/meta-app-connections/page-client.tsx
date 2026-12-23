"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  RefreshCw,
  ShieldCheck,
  AppWindow,
  Copy,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  organizationApi,
  type Organization,
} from "@/lib/organization-api";

import {
  metaAppConnectionApi,
  type MetaAppConnection,
} from "@/lib/meta-app-connection-api";

const EMPTY_FORM = {
  organization: "",
  appName: "",
  metaAppId: "",
  appSecret: "",
};

function organizationName(app: MetaAppConnection) {
  return typeof app.organization === "string"
    ? app.organization
    : app.organization.name;
}

export default function MetaAppConnectionsPage() {
  const [apps, setApps] = useState<MetaAppConnection[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");

  const [verification, setVerification] = useState<{
    callbackPath: string;
    token: string;
  } | null>(null);

  const [credential, setCredential] = useState<{
    id: string;
    type: "secret" | "discovery";
  } | null>(null);

  const [credentialValue, setCredentialValue] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [result, orgs] = await Promise.all([
        metaAppConnectionApi.list(),
        organizationApi.list(),
      ]);

      setApps(result.connections);
      setOrganizations(orgs);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load Meta Apps.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<void>) {
    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await action();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Request failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied to clipboard.");
    } catch {
      setError("Unable to copy. Please copy manually.");
    }
  }

  function callbackUrl(path: string) {
    return `https://surelysend.com${path}`;
  }

  const filteredApps = apps.filter((app) => {
    const orgId = typeof app.organization === "string"
      ? app.organization
      : app.organization._id;

    return (!filter || orgId === filter) &&
      `${app.appName} ${app.metaAppId} ${organizationName(app)}`
        .toLowerCase()
        .includes(search.toLowerCase());
  });

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Meta App Connections
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage independent Meta integrations for each organization.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={loading || busy}
            onClick={() => void load()}
          >
            <RefreshCw className="mr-2 size-4" />
            Refresh
          </Button>

          <Button
            disabled={busy}
            className="bg-green-700 text-white hover:bg-green-800"
            onClick={() => setShowForm(!showForm)}
          >
            <Plus className="mr-2 size-4" />
            Add Meta App
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total Apps", apps.length],
          ["Active Apps", apps.filter(a => a.isActive).length],
          ["Verified Webhooks", apps.filter(a => a.status === "verified").length],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-white p-5">
            <p className="text-sm text-zinc-500">{label}</p>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <p role="status" className="text-sm text-green-700">
          {message}
        </p>
      )}

      {showForm && (
        <form
          className="space-y-5 rounded-xl border bg-white p-6"
          onSubmit={event => {
            event.preventDefault();

            void run(async () => {
              const result = await metaAppConnectionApi.create(form);

              if (result.webhookVerifyToken) {
                setVerification({
                  callbackPath: result.connection.callbackPath,
                  token: result.webhookVerifyToken,
                });
              }

              setForm(EMPTY_FORM);
              setShowForm(false);
              await load();
              setMessage("Meta App created successfully.");
            });
          }}
        >
          <h2 className="font-semibold">Register Meta App</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Organization</Label>
              <select
                required
                disabled={busy}
                value={form.organization}
                className="h-9 w-full rounded-md border px-3 text-sm"
                onChange={e => setForm({
                  ...form, organization: e.target.value,
                })}
              >
                <option value="">Select organization</option>
                {organizations.filter(o => o.status === "active").map(o => (
                  <option key={o._id} value={o._id}>{o.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label>App Name</Label>
              <Input
                required
                minLength={2}
                maxLength={120}
                disabled={busy}
                value={form.appName}
                onChange={e => setForm({
                  ...form, appName: e.target.value,
                })}
              />
            </div>

            <div className="space-y-2">
              <Label>Meta App ID</Label>
              <Input
                required
                pattern="[0-9]{5,32}"
                disabled={busy}
                value={form.metaAppId}
                onChange={e => setForm({
                  ...form, metaAppId: e.target.value,
                })}
              />
            </div>

            <div className="space-y-2">
              <Label>Meta App Secret</Label>
              <Input
                required
                type="password"
                autoComplete="new-password"
                pattern="[a-fA-F0-9]{32}"
                disabled={busy}
                value={form.appSecret}
                onChange={e => setForm({
                  ...form, appSecret: e.target.value,
                })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setShowForm(false);
                setForm(EMPTY_FORM);
              }}
            >
              Cancel
            </Button>

            <Button type="submit" disabled={busy}>
              {busy ? "Saving..." : "Create Meta App"}
            </Button>
          </div>
        </form>
      )}

      {verification && (
        <section className="space-y-4 rounded-xl border bg-white p-6">
          <h2 className="font-semibold">Webhook configuration</h2>
          <p className="text-sm text-zinc-500">
            Copy these values into the Meta Developer Dashboard.
            The verification token is displayed only once.
          </p>

          <Label>Callback URL</Label>
          <div className="flex gap-2">
            <Input readOnly value={callbackUrl(verification.callbackPath)} />
            <Button
              variant="outline"
              onClick={() => void copy(callbackUrl(verification.callbackPath))}
            >
              <Copy className="size-4" />
            </Button>
          </div>

          <Label>Verification Token</Label>
          <div className="flex gap-2">
            <Input readOnly value={verification.token} />
            <Button
              variant="outline"
              onClick={() => void copy(verification.token)}
            >
              <Copy className="size-4" />
            </Button>
          </div>

          <Button
            variant="outline"
            onClick={() => setVerification(null)}
          >
            Close
          </Button>
        </section>
      )}

      {credential && (
        <form
          className="space-y-4 rounded-xl border bg-white p-6"
          onSubmit={e => {
            e.preventDefault();

            void run(async () => {
              if (credential.type === "secret") {
                await metaAppConnectionApi.rotateSecret(
                  credential.id, credentialValue,
                );
              } else {
                await metaAppConnectionApi.configureDiscoveryToken(
                  credential.id, credentialValue,
                );
              }

              setCredential(null);
              setCredentialValue("");
              setMessage("Credential updated successfully.");
              await load();
            });
          }}
        >
          <h2 className="font-semibold">
            {credential.type === "secret"
              ? "Rotate App Secret"
              : "Configure Discovery Token"}
          </h2>

          <Input
            required
            type="password"
            autoComplete="new-password"
            disabled={busy}
            value={credentialValue}
            onChange={e => setCredentialValue(e.target.value)}
            placeholder="Enter new credential"
          />

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setCredential(null);
                setCredentialValue("");
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              Save Credential
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3">
        <Input
          className="max-w-sm"
          placeholder="Search Meta Apps..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <select
          className="h-9 rounded-md border px-3 text-sm"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          <option value="">All organizations</option>
          {organizations.map(o => (
            <option key={o._id} value={o._id}>{o.name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Loading Meta Apps...</p>
      ) : filteredApps.length === 0 ? (
        <div className="rounded-xl border bg-white p-10 text-center text-sm text-zinc-500">
          No Meta App connections found.
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredApps.map(app => (
            <section key={app._id} className="space-y-4 rounded-xl border bg-white p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-green-50 p-3 text-green-700">
                  <AppWindow className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{app.appName}</h2>
                  <p className="text-xs text-zinc-500">
                    {organizationName(app)}
                  </p>
                </div>
                <span className="text-xs font-medium">
                  {app.isActive ? "Active" : "Inactive"}
                </span>
              </div>

              <div className="space-y-2 border-t pt-4 text-sm">
                <p>App ID: {app.metaAppId}</p>
                <p className="flex items-center gap-2">
                  <ShieldCheck className="size-4" />
                  Webhook: {app.status}
                </p>
                <div className="flex gap-2">
                  <Input readOnly value={callbackUrl(app.callbackPath)} />
                  <Button
                    variant="outline"
                    onClick={() => void copy(callbackUrl(app.callbackPath))}
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || !app.isActive}
                  onClick={() => {
                    setCredentialValue("");
                    setCredential({ id: app._id, type: "discovery" });
                  }}
                >
                  Discovery Token
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setCredentialValue("");
                    setCredential({ id: app._id, type: "secret" });
                  }}
                >
                  Rotate Secret
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || verification !== null}
                  onClick={() => {
                    if (!window.confirm(
                      "Regenerate the webhook verification token?",
                    )) return;

                    void run(async () => {
                      const result =
                        await metaAppConnectionApi.rotateWebhookToken(app._id);

                      if (result.webhookVerifyToken) {
                        setVerification({
                          callbackPath: result.connection.callbackPath,
                          token: result.webhookVerifyToken,
                        });
                      }

                      await load();
                    });
                  }}
                >
                  Webhook Token
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(
                      app.isActive
                        ? "Deactivate this Meta App? New sending requests and webhooks will be blocked."
                        : "Activate this Meta App?",
                    )) return;

                    void run(async () => {
                      await metaAppConnectionApi.update(app._id, {
                        isActive: !app.isActive,
                      });

                      await load();
                    });
                  }}
                >
                  {app.isActive ? "Deactivate" : "Activate"}
                </Button>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
