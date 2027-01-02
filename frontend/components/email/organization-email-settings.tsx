"use client";

import { useEffect, useState, type FormEvent } from "react";

import {
  emailConfigInput,
} from "@/components/email/email-configuration-panel";

interface Configuration {
  fromName: string;
  senderId: string | null;
  senderVerificationStatus: "pending" | "verified";
  smtpHost: string;
  smtpPort: 465 | 587;
  smtpSecurity: "tls" | "starttls";
  smtpUsername: string;
  replyTo: string;
  dailySendLimit: number;
  hourlySendLimit: number;
  sendIntervalSeconds: number;
  hasPassword: boolean;
  encryptionConfigured: boolean;
  liveSendingEnabled: boolean;
  globalLiveAvailable: boolean;
  connectionStatus: string;
  revision: number;
}

interface TestEmailResult {
  accepted: boolean;
  senderVerified: boolean;
  recipient: string;
  messageId: string;
}

async function requestSettings<T = Configuration>(
  id: string,
  options: RequestInit = {},
  action = ""
): Promise<T> {
  const response = await fetch(
    "/api/proxy/settings/organizations/" +
    encodeURIComponent(id) + "/email" + action,
    {
      ...options,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(options.method === "PATCH" || options.method === "POST"
          ? { "Content-Type": "application/json" }
          : {}),
      },
    }
  );

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Email settings request failed.");
  }

  return result.data;
}

export default function OrganizationEmailSettings({
  organizationId,
}: {
  organizationId: string;
}) {
  const [form, setForm] = useState<Configuration | null>(null);
  const [password, setPassword] = useState("");
  const [clearPassword, setClearPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [testing, setTesting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [version, setVersion] = useState(0);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [organizationId, version];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setError("");
    setForm(null);
    setDirty(false);
    setPassword("");
    setClearPassword(false);
  }
  useEffect(() => {
    const controller = new AbortController();

    requestSettings(organizationId, {
      signal: controller.signal,
    }).then(result => {
      if (!controller.signal.aborted) setForm(result);
    }).catch(err => {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : "Unable to load settings.");
      }
    });

    return () => controller.abort();
  }, [organizationId, version]);

  function change<K extends keyof Configuration>(
    key: K,
    value: Configuration[K]
  ) {
    setForm(current => current
      ? { ...current, [key]: value }
      : current
    );
    setNotice("");
    setDirty(true);
  }

  async function testConnection() {
    if (!form || saving || verifying || testing || dirty || !form.hasPassword) return;

    setVerifying(true);
    setError("");
    setNotice("");

    try {
      const verified = await requestSettings(
        organizationId,
        {
          method: "POST",
          body: JSON.stringify({
            revision: form.revision,
            confirmed: true,
          }),
        },
        "/verify"
      );

      setForm(verified);
      setNotice("SMTP authentication successful. No email was sent.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "SMTP verification failed.");

      try {
        setForm(await requestSettings(organizationId));
      } catch {
        // Preserve the original connection failure message.
      }
    } finally {
      setVerifying(false);
    }
  }

  async function sendTestEmail() {
    if (
      !form ||
      saving ||
      verifying ||
      testing ||
      dirty ||
      !form.senderId ||
      !form.hasPassword ||
      form.connectionStatus !== "verified"
    ) return;

    if (!window.confirm(
      "Send one test email to " + form.smtpUsername + "?"
    )) return;

    setTesting(true);
    setError("");
    setNotice("");

    try {
      const result = await requestSettings<TestEmailResult>(
        organizationId,
        {
          method: "POST",
          body: JSON.stringify({
            confirmed: true,
            senderId: form.senderId,
            revision: form.revision,
          }),
        },
        "/test"
      );

      setNotice(
        "SMTP accepted the test email for " +
        result.recipient +
        ". Check the inbox or spam folder." +
        (result.senderVerified
          ? " Sender verified."
          : " Sender verification was not saved.")
      );

      try {
        setForm(await requestSettings(organizationId));
      } catch {
        // The test email was accepted. Never resend automatically.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Test email submission failed.");
    } finally {
      setTesting(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();

    if (!form || saving || verifying || testing) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const saved = await requestSettings(organizationId, {
        method: "PATCH",
        body: JSON.stringify({
          smtpHost: form.smtpHost,
          smtpPort: form.smtpPort,
          smtpSecurity: form.smtpSecurity,
          smtpUsername: form.smtpUsername,
          fromName: form.fromName,
          replyTo: form.replyTo,
          dailySendLimit: form.dailySendLimit,
          hourlySendLimit: form.hourlySendLimit,
          sendIntervalSeconds: form.sendIntervalSeconds,
          revision: form.revision,
          liveSendingEnabled: form.liveSendingEnabled,
          password: password || undefined,
          clearPassword,
        }),
      });

      setForm(saved);
      setDirty(false);
      setPassword("");
      setClearPassword(false);
      setNotice("Organization email settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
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

      {!form ? (
        <div className="rounded-xl border p-5">
          {error ? (
            <button
              type="button"
              className="rounded-lg border px-4 py-2 text-sm"
              onClick={() => setVersion(value => value + 1)}
            >
              Reload settings
            </button>
          ) : "Loading email settings..."}
        </div>
      ) : (
        <form onSubmit={save} className="space-y-5 rounded-xl border bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">SMTP Configuration</h3>

            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-800">
              {form.connectionStatus === "verified"
                ? "Verified"
                : form.connectionStatus === "failed"
                  ? "Verification failed"
                  : "Verification pending"}
            </span>
          </div>

          {!form.encryptionConfigured && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              SMTP password storage requires the server encryption key to be configured.
            </p>
          )}

          <fieldset disabled={saving || verifying || testing} className="space-y-4">

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">
                <span>From Name</span>
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  className={emailConfigInput}
                  value={form.fromName}
                  onChange={e => change("fromName", e.target.value)}
                />
              </label>

              <label className="space-y-1.5 text-sm font-medium">
                <span>From Email / SMTP Username</span>
                <input
                  required
                  type="email"
                  autoComplete="off"
                  className={emailConfigInput}
                  value={form.smtpUsername}
                  onChange={e => change("smtpUsername", e.target.value)}
                />
              </label>
            </div>

            {!form.senderId ? (
              <p className="text-sm text-gray-500">
                Save settings once to create the sender identity automatically.
              </p>
            ) : (
              <p className="text-sm text-gray-600">
                Sender verification: {form.senderVerificationStatus === "verified"
                  ? "Verified"
                  : "Pending test email"}
              </p>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">
                <span>SMTP Host</span>
                <input
                  required
                  className={emailConfigInput}
                  placeholder="smtp.example.com"
                  value={form.smtpHost}
                  onChange={e => change("smtpHost", e.target.value)}
                />
              </label>

              <label className="space-y-1.5 text-sm font-medium">
                <span>SMTP Port / Encryption</span>
                <select
                  className={emailConfigInput}
                  value={form.smtpPort}
                  onChange={e => {
                    const port = Number(e.target.value) as 465 | 587;
                    setDirty(true);

                    setForm(current => current ? {
                      ...current,
                      smtpPort: port,
                      smtpSecurity: port === 465 ? "tls" : "starttls",
                    } : current);
                  }}
                >
                  <option value={587}>587 — STARTTLS</option>
                  <option value={465}>465 — TLS</option>
                </select>
              </label>

              <label className="space-y-1.5 text-sm font-medium">
                <span>SMTP Password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  disabled={!form.encryptionConfigured || clearPassword}
                  className={emailConfigInput}
                  placeholder={form.hasPassword
                    ? "Saved — enter only to replace"
                    : "Enter password"}
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    setDirty(true);
                  }}
                />
              </label>

              <label className="space-y-1.5 text-sm font-medium">
                <span>Reply-to Email (optional)</span>
                <input
                  type="email"
                  className={emailConfigInput}
                  value={form.replyTo}
                  onChange={e => change("replyTo", e.target.value)}
                />
              </label>

              {form.hasPassword && (
                <label className="flex items-center gap-2 self-end py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={clearPassword}
                    onChange={e => {
                      setClearPassword(e.target.checked);
                      setDirty(true);

                      if (e.target.checked) setPassword("");
                    }}
                  />
                  Remove saved password
                </label>
              )}
            </div>

            <h3 className="border-t pt-4 font-semibold">Sending Limits</h3>

            <div className="grid gap-4 md:grid-cols-3">
              {([
                ["dailySendLimit", "Daily email limit", 10000],
                ["hourlySendLimit", "Hourly email limit", 1000],
                ["sendIntervalSeconds", "Sending interval (seconds)", 3600],
              ] as const).map(([key, label, max]) => (
                <label key={key} className="space-y-1.5 text-sm font-medium">
                  <span>{label}</span>
                  <input
                    type="number"
                    required
                    min={1}
                    max={max}
                    step={1}
                    className={emailConfigInput}
                    value={form[key]}
                    onChange={e => change(key, Number(e.target.value))}
                  />
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div className="text-sm text-gray-500">
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={form.liveSendingEnabled}
                  disabled={
                    saving || verifying || testing ||
                    (!form.liveSendingEnabled && (
                      !form.globalLiveAvailable ||
                      form.senderVerificationStatus !== "verified"
                    ))
                  }
                  onChange={e => {
                    setForm(previous => previous ? {
                      ...previous,
                      liveSendingEnabled: e.target.checked,
                    } : previous);
                    setDirty(true);
                  }}
                />
                Enable Live Email Sending
              </label>
              {!form.globalLiveAvailable && (
                <p className="mt-1 text-xs text-amber-700">
                  Live sending is disabled on the server.
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={
                saving ||
                verifying ||
                testing ||
                dirty ||
                !form.hasPassword ||
                !form.encryptionConfigured
              }
              onClick={() => void testConnection()}
              className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-700 disabled:opacity-40"
            >
              {verifying ? "Testing..." : "Test Connection"}
            </button>

            <button
              type="button"
              disabled={
                saving ||
                verifying ||
                testing ||
                dirty ||
                !form.senderId ||
                !form.hasPassword ||
                !form.encryptionConfigured ||
                form.connectionStatus !== "verified"
              }
              onClick={() => void sendTestEmail()}
              className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-700 disabled:opacity-40"
            >
              {testing ? "Sending..." : "Send Test Email"}
            </button>

            <button
              type="submit"
              disabled={saving || verifying || testing}
              className="rounded-lg bg-[#00A878] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Email Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
