"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { organizationApi, type Organization } from "@/lib/organization-api";
import { whatsAppAccountApi, type WhatsAppAccount } from "@/lib/whatsapp-account-api";
import { fetchMetaBusinessDetails, type MetaBusinessDiscovery } from "@/lib/meta-business-discovery-api";
import { saveMetaPortfolio } from "@/lib/meta-business-portfolio-api";

type Owner = string | { _id: string };
type App = {
  _id: string; organization: Owner; appName: string; metaAppId: string;
  callbackPath: string; status: string; isActive: boolean;
  discoveryTokenConfigured?: boolean;
};
type Account = WhatsAppAccount & { metaAppConnection?: string | null };
type Portfolio = { businessPortfolioId: string; businessName?: string };
type AppResponse = { connection: App; webhookVerifyToken?: string };

function ownerId(value: Owner | null | undefined) {
  return typeof value === "string" ? value : value?._id ?? "";
}

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch("/api/proxy" + path, {
    method, credentials: "include", cache: "no-store",
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success) {
    // Never render arbitrary upstream errors in a credential-entry page.
    throw new Error("Request failed (" + response.status + "). Check the selected configuration and credentials.");
  }
  return data as T;
}

const input = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-100";
const primary = "rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50";
const secondary = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-medium text-slate-700">{label}{children}</label>;
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-xl border bg-white p-5 shadow-sm">
    <h2 className="mb-4 text-base font-semibold text-slate-900">{title}</h2>{children}
  </section>;
}

export default function WhatsAppSetupPage({
  fixedOrganizationId,
}: { fixedOrganizationId?: string } = {}) {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [apps, setApps] = useState<App[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [org, setOrg] = useState(fixedOrganizationId ?? "");
  const [appId, setAppId] = useState("");
  const [appName, setAppName] = useState("");
  const [metaId, setMetaId] = useState("");
  const [secret, setSecret] = useState("");
  const [token, setToken] = useState("");
  const [verifyToken, setVerifyToken] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [discovery, setDiscovery] = useState<MetaBusinessDiscovery | null>(null);
  const [phoneId, setPhoneId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [sendingToken, setSendingToken] = useState("");
  const [busy, setBusy] = useState("Loading configuration");
  const [scopeLoading, setScopeLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [replacementSecret, setReplacementSecret] = useState("");
  const [renameApp, setRenameApp] = useState("");
  const app = apps.find(a => a._id === appId && ownerId(a.organization) === org);
  const account = accounts.find(a => a._id === accountId && ownerId(a.organization) === org && a.metaAppConnection === appId);
  const scopedApps = apps.filter(a => ownerId(a.organization) === org && a.isActive);
  const scopedAccounts = accounts.filter(a => ownerId(a.organization) === org && a.metaAppConnection === appId && a.isActive);
  const phones = discovery?.whatsappAccounts.flatMap(w => w.phoneNumbers.map(p => ({ ...p, wabaId: w.wabaId, wabaName: w.wabaName }))) ?? [];
  const selectedPhone = phones.find(p => p.phoneNumberId === phoneId);
  const locked = !!busy || scopeLoading;
  const ready = !!(app?.status === "verified" && app.isActive && account?.isActive && account.status === "connected" && account.webhookSubscribed);

  useEffect(() => {
    let cancelled = false;
    Promise.all([organizationApi.list(), api<{ connections: App[] }>("/meta-app-connections")])
      .then(([o, a]) => {
        if (cancelled) return;
        setOrganizations(o.filter(x => x.status === "active"));
        setApps(a.connections);
        if (fixedOrganizationId) {
          const selected = o.find(
            x => x._id === fixedOrganizationId && x.status === "active"
          );
          if (!selected) {
            setOrg("");
            setError("Organization must be active before configuration.");
          } else {
            const existing = a.connections.filter(
              x => ownerId(x.organization) === fixedOrganizationId && x.isActive
            );
            if (existing.length === 1) setAppId(existing[0]._id);
          }
        }
      })
      .catch(() => { if (!cancelled) setError("Unable to load setup. Sign in as Super Admin and reload."); })
      .finally(() => { if (!cancelled) setBusy(""); });
    return () => { cancelled = true; };
  }, [fixedOrganizationId]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [org, appId];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setScopeLoading(Boolean(org && appId));
  }
  useEffect(() => {
    if (!org || !appId) {

      return;
    }
    let cancelled = false;

    const query = new URLSearchParams({ organizationId: org, metaAppConnectionId: appId });
    Promise.all([
      whatsAppAccountApi.list(org),
      api<{ portfolios: Portfolio[] }>("/meta-business-portfolios?" + query),
    ]).then(([a, p]) => {
      if (cancelled) return;
      setAccounts(a.accounts);
      setPortfolios(p.portfolios);
      const available = (a.accounts as Account[]).filter(x => x.metaAppConnection === appId && x.isActive && ownerId(x.organization) === org);
      setAccountId(prev => available.some(x => x._id === prev) ? prev : available.length === 1 ? available[0]._id : "");
      setBusinessId(prev => prev || (p.portfolios.length === 1 ? p.portfolios[0].businessPortfolioId : ""));
    }).catch(() => { if (!cancelled) setError("Unable to load saved accounts and portfolios."); })
      .finally(() => { if (!cancelled) setScopeLoading(false); });
    return () => { cancelled = true; };
  }, [org, appId]);

  function resetScope() {
    setScopeLoading(false);
    setReplacementSecret("");
    setRenameApp("");
    setAccountId(""); setAccounts([]); setPortfolios([]); setBusinessId("");
    setDiscovery(null); setPhoneId(""); setToken(""); setSecret("");
    setSendingToken(""); setVerifyToken(""); setError(""); setNotice("");
  }
  function chooseOrg(id: string) {
    resetScope(); setOrg(id); setAppName(""); setMetaId("");
    const available = apps.filter(a => ownerId(a.organization) === id && a.isActive);
    setAppId(available.length === 1 ? available[0]._id : "");
  }
  function chooseApp(id: string) {
    resetScope(); setAppId(id); setAppName(""); setMetaId("");
  }
  function putApp(value: App) {
    setApps(prev => [...prev.filter(x => x._id !== value._id), value]);
  }
  async function refreshAccount(id: string, expectedApp: string) {
    const { account: value } = await whatsAppAccountApi.get(id);
    const updated = value as Account;
    if (ownerId(updated.organization) !== org || updated.metaAppConnection !== expectedApp) {
      throw new Error("Account does not match the selected organization and Meta App.");
    }
    setAccounts(prev => [...prev.filter(x => x._id !== updated._id), updated]);
    setAccountId(updated._id);
    return updated;
  }
  async function run(label: string, fn: () => Promise<void>) {
    if (locked) return;
    setError(""); setNotice(""); setBusy(label);
    try { await fn(); }
    catch (e) {
      // All messages written here are local or from existing sanitized APIs.
      setError(e instanceof Error ? e.message : "Setup failed. Refresh and retry.");
    }
    finally { setBusy(""); }
  }
  async function ensureApp() {
    let current = app;
    if (appId && !current) throw new Error("Selected Meta App is unavailable. Reload setup.");
    if (!current) {
      if (!org || !appName.trim() || !/^\d{5,32}$/.test(metaId.trim()) || !/^[a-f0-9]{32}$/i.test(secret.trim()))
        throw new Error("Enter organization, app name, Meta App ID and App Secret.");
      if (!token.trim()) throw new Error("Enter the Meta access token.");
      const existing = await api<{ connections: App[] }>("/meta-app-connections?organization=" + encodeURIComponent(org));
      current = existing.connections.find(a => a.metaAppId === metaId.trim());
      if (current) {
        if (!current.isActive || ownerId(current.organization) !== org)
          throw new Error("Existing app is unavailable. Use advanced settings.");
      } else {
        const result = await api<AppResponse>("/meta-app-connections", "POST", {
          organization: org, appName: appName.trim(), metaAppId: metaId.trim(), appSecret: secret.trim(),
        });
        current = result.connection;
        setVerifyToken(result.webhookVerifyToken || "");
      }
      putApp(current); setAppId(current._id); setSecret("");
    }
    if (token.trim()) {
      await api("/meta-app-connections/" + current._id + "/discovery-token", "PATCH", { accessToken: token.trim() });
      setToken("");
      const result = await api<AppResponse>("/meta-app-connections/" + current._id);
      current = result.connection; putApp(current);
    }
    return current;
  }
  async function discover() {
    if (!/^\d+$/.test(businessId.trim())) throw new Error("Enter a valid Business Portfolio ID.");
    if (!app || token.trim())
      throw new Error("Save Meta configuration first.");
    const current = app;
    const result = await fetchMetaBusinessDetails(org, current._id, businessId.trim());
    setDiscovery(result);
    setSendingToken("");
    const found = result.whatsappAccounts.flatMap(w => w.phoneNumbers);
 setPhoneId(found.length === 1 ? found[0].phoneNumberId : "");
    setNotice("Meta business details retrieved. Select the number to register.");
  }
  async function connect(id: string, current: App) {
    if (token.trim())
      throw new Error("Save Meta configuration first.");
    const value = await refreshAccount(id, current._id);
    if (!value.isActive) throw new Error("The selected number is inactive.");
    if (value.status !== "connected") {
      if (sendingToken.trim()) {
        await whatsAppAccountApi.update(id, { accessToken: sendingToken.trim() });
        setSendingToken("");
        await whatsAppAccountApi.verify(id);
      } else {
        await api("/whatsapp-accounts/" + id + "/connect-from-discovery", "POST", {
          organizationId: org, metaAppConnectionId: current._id,
        });
      }
    }
    await refreshAccount(id, current._id);
    setNotice("Phone connection verified. Complete the webhook checks below.");
  }

  return <div className={fixedOrganizationId ? "space-y-5" : "mx-auto max-w-5xl space-y-5 p-4 md:p-6"}>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{fixedOrganizationId ? "Official WhatsApp API" : "WhatsApp Integration"}</h1>
        <p className="mt-1 text-sm text-slate-600">Connect an official WhatsApp number or resume a saved setup.</p>
      </div>
      <span className={"rounded-full px-3 py-1.5 text-sm font-medium " + (ready ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700")}>{ready ? "Connection verified" : "Setup incomplete"}</span>
    </header>
    {busy && <p role="status" className="rounded-lg bg-slate-100 p-3 text-sm">{busy}…</p>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <Section title="1. Organization, Meta App and Access Token">
      <div className="grid gap-4 md:grid-cols-2">
        {!fixedOrganizationId && <Field label="Organization"><select className={input} value={org} disabled={locked || !!fixedOrganizationId} onChange={e => chooseOrg(e.target.value)}>
          <option value="">Select organization</option>
          {organizations.map(o => <option key={o._id} value={o._id}>{o.name}</option>)}
        </select></Field>}
        <Field label="Meta App"><select className={input} value={appId} disabled={!org || locked} onChange={e => chooseApp(e.target.value)}>
          <option value="">Register new Meta App</option>
          {scopedApps.map(a => <option key={a._id} value={a._id}>{a.appName} — {a.metaAppId}</option>)}
        </select></Field>
        {org && !app && <>
          <Field label="App name"><input className={input} value={appName} disabled={locked} onChange={e => setAppName(e.target.value)} /></Field>
          <Field label="Meta App ID"><input className={input} inputMode="numeric" value={metaId} disabled={locked} onChange={e => setMetaId(e.target.value)} /></Field>
          <Field label="App Secret"><input className={input} type="password" autoComplete="new-password" value={secret} disabled={locked} onChange={e => setSecret(e.target.value)} /></Field>
        </>}
        {org && <Field label={app?.discoveryTokenConfigured ? "Meta Access Token (saved; enter only to replace)" : "Meta Access Token"}>
          <input className={input} type="password" autoComplete="new-password" value={token} disabled={locked} onChange={e => setToken(e.target.value)} placeholder={app?.discoveryTokenConfigured ? "Saved securely" : "Paste permanent access token from Meta"} />
        </Field>}
      </div>
      {org && <p className="mt-3 text-xs text-slate-600">
        Generate the access token in Meta with business_management,
        whatsapp_business_management and whatsapp_business_messaging
        permissions. Save it here, not in the webhook verify token field.
      </p>}
      {org && <div className="mt-4 flex flex-wrap gap-2">
        <button className={secondary} disabled={locked || (!!app && !token.trim())} onClick={() => void run("Saving Meta configuration", async () => { await ensureApp(); setNotice("Meta configuration saved."); })}>Save Meta configuration</button>
        {app && <a className={secondary} target="_blank" rel="noreferrer" href={"https://developers.facebook.com/apps/" + encodeURIComponent(app.metaAppId) + "/"}>Open Meta App ↗</a>}
      </div>}
    </Section>

    <Section title="2. Business Portfolio and WhatsApp Number">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Business Portfolio ID">
          <input className={input} list="saved-meta-portfolios" inputMode="numeric" value={businessId} disabled={!org || locked} onChange={e => { setBusinessId(e.target.value); setDiscovery(null); setPhoneId(""); }} />
          <datalist id="saved-meta-portfolios">{portfolios.map(p => <option key={p.businessPortfolioId} value={p.businessPortfolioId}>{p.businessName || p.businessPortfolioId}</option>)}</datalist>
        </Field>
        <div className="flex items-end"><button className={primary} disabled={!app || !!token.trim() || !businessId.trim() || locked} onClick={() => void run("Retrieving numbers from Meta", discover)}>Find WhatsApp numbers</button></div>
      </div>
      {discovery && <div className="mt-4 rounded-lg border p-3">
        <p className="mb-3 text-sm font-semibold">{discovery.businessName || "Meta Business Portfolio"}</p>
        {phones.length === 0 ? <p className="text-sm text-slate-600">No numbers returned by Meta.</p> : <Field label="Choose WhatsApp number">
          <select className={input} value={phoneId} disabled={locked} onChange={e => { setPhoneId(e.target.value); setSendingToken(""); }}>
            <option value="">Select phone</option>
            {phones.map(p => <option key={p.phoneNumberId} value={p.phoneNumberId}>{p.displayPhoneNumber || p.phoneNumberId} — {p.verifiedName || p.wabaName || p.wabaId}</option>)}
          </select>
        </Field>}
        <button className={primary + " mt-3"} disabled={!selectedPhone || !app || locked} onClick={() => void run("Registering and verifying phone", async () => {
          if (!app || !selectedPhone) return;
          await saveMetaPortfolio(org, app._id, discovery.businessPortfolioId, selectedPhone.phoneNumberId);
          const result = await whatsAppAccountApi.list(org);
          setAccounts(result.accounts);
          const existing = (result.accounts as Account[]).find(a => a.phoneNumberId === selectedPhone.phoneNumberId && a.wabaId === selectedPhone.wabaId && a.metaAppConnection === app._id && ownerId(a.organization) === org);
          if (!existing) throw new Error("Registration could not be matched. Reload the page before trying again.");
          setAccountId(existing._id);
          await connect(existing._id, app);
        })}>Register &amp; connect selected number</button>
      </div>}
      {app && <div className="mt-5 space-y-3">
        <Field label="Saved WhatsApp Accounts">
          <select className={input} value={accountId} disabled={locked} onChange={e => { setAccountId(e.target.value); setSendingToken(""); setNotice(""); setError(""); }}>
            <option value="">{scopeLoading ? "Loading saved numbers…" : "Select registered number"}</option>
            {scopedAccounts.map(a => <option key={a._id} value={a._id}>{a.displayPhoneNumber} — {a.name} ({a.status})</option>)}
          </select>
        </Field>
        {account && <>
 <p className="text-sm text-slate-700">Status: <strong>{account.status}</strong> · WABA: {account.wabaId} · Phone ID: {account.phoneNumberId}</p>
          {account.status !== "connected" && <details className="rounded-lg border p-3">
            <summary className="cursor-pointer text-sm font-medium">Use a separate sending token (optional)</summary>
            <div className="mt-3"><Field label="Sending token"><input className={input} type="password" autoComplete="new-password" disabled={locked} value={sendingToken} onChange={e => setSendingToken(e.target.value)} /></Field></div>
          </details>}
          <div className="flex flex-wrap gap-2">
            {account.status !== "connected" && <button className={primary} disabled={locked} onClick={() => void run("Connecting registered account", async () => { await connect(account._id, app); })}>Connect &amp; verify</button>}
            {account.status === "connected" && <button className={secondary} disabled={locked} onClick={() => void run("Verifying saved account", async () => { try { await whatsAppAccountApi.verify(account._id); } finally { await refreshAccount(account._id, app._id); } setNotice("Saved account verified."); })}>Verify saved account</button>}
            <Link className={secondary} href={"/admin/accounts/" + account._id}>Account details</Link>
          </div>
        </>}
      </div>}
    </Section>

    {app && <Section title="3. Webhook Configuration">
      <p className="mb-4 text-sm text-slate-600">Copy the callback URL and verify token into this Meta App&apos;s WhatsApp webhook settings, then subscribe to messages. Afterwards verify the subscription here.</p>
      <Field label="Callback URL"><div className="flex gap-2">
        <input className={input} readOnly value={"https://surelysend.com" + app.callbackPath} />
        <button className={secondary} onClick={() => void navigator.clipboard.writeText("https://surelysend.com" + app.callbackPath).then(() => setNotice("Callback URL copied.")).catch(() => setError("Copy the URL manually."))}>Copy</button>
      </div></Field>
      <div className="mt-3">
        {verifyToken ? <Field label="Webhook Verify Token (shown once)"><div className="flex gap-2">
          <input className={input} readOnly type="text" value={verifyToken} />
          <button className={secondary} onClick={() => void navigator.clipboard.writeText(verifyToken).then(() => setNotice("Verify token copied.")).catch(() => setError("Copy the token manually."))}>Copy</button>
        </div></Field> : <p className="text-sm text-slate-600">The existing verify token is not retrievable. Generate a replacement only if you no longer have it.</p>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {app.status !== "verified" && !verifyToken &&
        <button className={secondary} disabled={locked} onClick={() => {
          if (!window.confirm("Generate a replacement token? The old verification token will become invalid. Update Meta's webhook configuration afterwards.")) return;
          void run("Generating webhook token", async () => {
            const result = await api<AppResponse>("/meta-app-connections/" + app._id + "/rotate-webhook-token", "POST");
            setVerifyToken(result.webhookVerifyToken || ""); putApp(result.connection);
          });
        }}>Generate new verify token</button>}
        <a className={secondary} target="_blank" rel="noreferrer" href={"https://developers.facebook.com/apps/" + encodeURIComponent(app.metaAppId) + "/"}>Configure in Meta ↗</a>
        <button className={primary} disabled={locked} onClick={() => void run("Checking webhook", async () => {
          const result = await api<AppResponse>("/meta-app-connections/" + app._id);
          putApp(result.connection);
          if (account?.status === "connected") {
            await whatsAppAccountApi.syncWebhook(account._id);
            const latest = await refreshAccount(account._id, app._id);
            setNotice(result.connection.status === "verified" && latest.webhookSubscribed ? "Callback and WABA subscription verified." : "Webhook checks are incomplete. Confirm the callback and WABA subscription in Meta.");
          } else setNotice("Callback status refreshed. Connect the phone before checking its subscription.");
        })}>Check webhook</button>
      </div>
      <div className="mt-4 grid gap-2 text-sm md:grid-cols-2">
        <p>Callback: <strong>{app.status === "verified" ? "Verified" : "Pending"}</strong></p>
        <p>WABA subscription: <strong>{account?.webhookSubscribed ? "Verified" : "Pending"}</strong></p>
      </div>
    </Section>}
    <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <summary className="cursor-pointer font-medium">Advanced Meta App settings</summary>
      <div className="mt-4 space-y-4">
        {app && app.isActive && <>
          <Field label="Change App name">
            <div className="flex flex-wrap gap-2">
              <input className={input + " flex-1"} value={renameApp} maxLength={120} placeholder={app.appName} disabled={locked} onChange={e => setRenameApp(e.target.value)} />
              <button className={secondary} disabled={locked || renameApp.trim().length < 2} onClick={() => void run("Updating App name", async () => {
                const result = await api<AppResponse>("/meta-app-connections/" + app._id, "PATCH", { appName: renameApp.trim() });
                putApp(result.connection); setRenameApp(""); setNotice("App name updated.");
              })}>Save name</button>
            </div>
          </Field>
          <Field label="Replace App Secret">
            <div className="flex flex-wrap gap-2">
              <input className={input + " flex-1"} type="password" autoComplete="new-password" placeholder="New Meta App Secret" value={replacementSecret} disabled={locked} onChange={e => setReplacementSecret(e.target.value)} />
              <button className={secondary} disabled={locked || !/^[a-f0-9]{32}$/i.test(replacementSecret.trim())} onClick={() => {
                if (!window.confirm("Replace the stored App Secret? An incorrect secret can interrupt webhook processing.")) return;
                void run("Replacing App Secret", async () => {
                  await api("/meta-app-connections/" + app._id + "/app-secret", "PATCH", { appSecret: replacementSecret.trim() });
                  setReplacementSecret(""); setNotice("App Secret replaced. Verify the saved access token and webhook.");
                });
              }}>Replace secret</button>
            </div>
          </Field>
          <button className={secondary + " text-red-700"} disabled={locked} onClick={() => {
            if (!window.confirm("Deactivate this Meta App? Its accounts will no longer be eligible for sending.")) return;
            void run("Deactivating Meta App", async () => {
              const result = await api<AppResponse>("/meta-app-connections/" + app._id, "PATCH", { isActive: false });
              putApp(result.connection); chooseApp(""); setNotice("Meta App deactivated.");
            });
          }}>Deactivate selected app</button>
        </>}
        {apps.filter(a => ownerId(a.organization) === org && !a.isActive).map(a => (
          <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
            <div><strong>{a.appName}</strong><p className="text-xs text-slate-500">{a.metaAppId} · Inactive</p></div>
            <button className={secondary} disabled={locked} onClick={() => {
              if (!window.confirm("Reactivate this Meta App?")) return;
              void run("Reactivating Meta App", async () => {
                const result = await api<AppResponse>("/meta-app-connections/" + a._id, "PATCH", { isActive: true });
                putApp(result.connection); chooseApp(a._id); setNotice("Meta App reactivated.");
              });
            }}>Reactivate</button>
          </div>
        ))}
        {!app && !apps.some(a => ownerId(a.organization) === org && !a.isActive) && <p className="text-slate-500">Select or register a Meta App to manage it.</p>}
      </div>
    </details>
  </div>;
}
