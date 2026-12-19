"use client";

import ActivityLogs from "@/components/settings/activity-logs";
import {
  qrCampaignSettingsApi,
  type QrCampaignSettings,
} from "@/lib/qr-campaign-settings-api";

import { useEffect, useState } from "react";
import {
  settingsApi,
  type PlatformSettings,
} from "@/lib/settings-api";
import {
  Settings,
  Smartphone,
  Webhook,
  ShieldCheck,
  Bell,
  CreditCard,
  ScrollText,
  Building2,
  Save,
  ExternalLink,
  Info,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

const tabs = [
  { id: "general", label: "General", icon: Settings },
  { id: "whatsapp", label: "WhatsApp", icon: Smartphone },
  { id: "webhooks", label: "Webhooks & API", icon: Webhook },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "logs", label: "Activity Logs", icon: ScrollText },
] as const;

type TabId = (typeof tabs)[number]["id"];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">{children}</CardContent>
    </Card>
  );
}

function Field({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input value={value} readOnly className="bg-muted/40" />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ComingSoon({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Section title={title} description={description}>
      <div className="rounded-lg border border-dashed p-6 text-center">
        <Info className="mx-auto mb-3 h-7 w-7 text-muted-foreground" />
        <h3 className="font-medium">Configuration coming soon</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          This module is planned but is not yet connected to the backend.
        </p>
      </div>
    </Section>
  );
}

const QR_SETTINGS_LIMITS = {
  maxRecipientsPerCampaign: { min: 1, max: 100000 },
  sendIntervalSeconds: { min: 30, max: 3600 },
  maxRecipientsPerDay: { min: 1, max: 100 },
} as const;

function isValidQrSettings(settings: QrCampaignSettings): boolean {
  return (
    Object.entries(QR_SETTINGS_LIMITS).every(([key, limits]) => {
      const value = settings[key as keyof QrCampaignSettings];
      return Number.isInteger(value) &&
        value >= limits.min &&
        value <= limits.max;
    })
  );
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>("general");
  const [qrSettings, setQrSettings] = useState<QrCampaignSettings>({
    maxRecipientsPerCampaign: 2,
    sendIntervalSeconds: 30,
    maxRecipientsPerDay: 100,
  });
  const [qrLoading, setQrLoading] = useState(true);
  const [qrSaving, setQrSaving] = useState(false);
  const [qrError, setQrError] = useState("");
  const [qrSuccess, setQrSuccess] = useState("");

  useEffect(() => {
    let active = true;
    qrCampaignSettingsApi.get()
      .then(data => { if (active) setQrSettings(data); })
      .catch(error => {
        if (active) setQrError(
          error instanceof Error ? error.message : "Unable to load QR settings"
        );
      })
      .finally(() => { if (active) setQrLoading(false); });
    return () => { active = false; };
  }, []);

  async function saveQrSettings() {
    setQrSaving(true);
    setQrError("");
    setQrSuccess("");
    try {
      const saved = await qrCampaignSettingsApi.update(qrSettings);
      setQrSettings(saved);
      setQrSuccess("QR settings saved successfully. Updated limits apply to subsequent QR sending decisions.");
    } catch (error) {
      setQrError(
        error instanceof Error ? error.message : "Unable to save QR settings"
      );
    } finally {
      setQrSaving(false);
    }
  }

  const [general, setGeneral] = useState<PlatformSettings>({
    platformName: "SurelySend",
    timezone: "Asia/Kolkata",
    language: "English",
    dateFormat: "DD/MM/YYYY",
  });

  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [settingsSuccess, setSettingsSuccess] = useState("");

  useEffect(() => {
    let active = true;

    settingsApi.get()
      .then((data) => {
        if (active) setGeneral(data);
      })
      .catch((error) => {
        if (active) {
          setSettingsError(
            error instanceof Error ? error.message : "Unable to load settings"
          );
        }
      })
      .finally(() => {
        if (active) setLoadingSettings(false);
      });

    return () => { active = false; };
  }, []);

  async function saveGeneralSettings() {
    setSavingSettings(true);
    setSettingsError("");
    setSettingsSuccess("");

    try {
      const saved = await settingsApi.update(general);
      setGeneral(saved);
      setSettingsSuccess("Settings saved successfully.");
    } catch (error) {
      setSettingsError(
        error instanceof Error ? error.message : "Unable to save settings"
      );
    } finally {
      setSavingSettings(false);
    }
  }

  const currentTab = tabs.find((tab) => tab.id === activeTab)!;

  return (
    <div className="w-full min-w-0 space-y-7">
      <div>
        <div className="flex items-center gap-3">
          <Settings className="h-7 w-7 text-green-600" />
          <h1 className="text-2xl font-bold tracking-tight text-[#24242B]">Settings</h1>
        </div>
        <p className="mt-1 text-[13px] text-[#888894]">
          Manage SurelySend platform configuration, integrations, and security.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={activeTab === tab.id ? "page" : undefined}
                className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                  activeTab === tab.id
                    ? "bg-green-50 font-medium text-green-700 dark:bg-green-950 dark:text-green-300"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        <main className="min-w-0 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">{currentTab.label}</h2>
            <Badge variant="outline">SurelySend</Badge>
          </div>

          {activeTab === "general" && (
            <Section
              title="General Settings"
              description="Basic information and default platform preferences."
            >
              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="platformName">Platform Name</Label>
                  <Input
                    id="platformName"
                    value={general.platformName}
                    disabled={loadingSettings || savingSettings}
                    maxLength={100}
                    onChange={(e) => {
                      setSettingsSuccess("");
                      setGeneral({ ...general, platformName: e.target.value });
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <select
                    id="timezone"
                    value={general.timezone}
                    disabled={loadingSettings || savingSettings}
                    onChange={(e) => {
                      setSettingsSuccess("");
                      setGeneral({ ...general, timezone: e.target.value });
                    }}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {[
                      "Asia/Kolkata",
                      "UTC",
                      "America/New_York",
                      "Europe/London",
                      "Asia/Dubai",
                      "Asia/Singapore",
                    ].map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="language">Default Language</Label>
                  <select
                    id="language"
                    value={general.language}
                    disabled={loadingSettings || savingSettings}
                    onChange={(e) => {
                      setSettingsSuccess("");
                      setGeneral({ ...general, language: e.target.value });
                    }}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dateFormat">Date Format</Label>
                  <select
                    id="dateFormat"
                    value={general.dateFormat}
                    disabled={loadingSettings || savingSettings}
                    onChange={(e) => {
                      setSettingsSuccess("");
                      setGeneral({ ...general, dateFormat: e.target.value });
                    }}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>
              </div>

              {settingsError && (
                <p role="alert" className="text-sm text-red-600">
                  {settingsError}
                </p>
              )}

              {settingsSuccess && (
                <p role="status" className="text-sm text-green-700">
                  {settingsSuccess}
                </p>
              )}

              <Button
                disabled={
                  loadingSettings ||
                  savingSettings ||
                  general.platformName.trim().length < 2
                }
                onClick={saveGeneralSettings}
              >
                <Save className="mr-2 h-4 w-4" />
                {savingSettings ? "Saving..." : "Save Changes"}
              </Button>
            </Section>
          )}

          {activeTab === "whatsapp" && (
            <Section
              title="QR Campaign Settings"
              description="Configure QR campaign recipient limits, sending intervals and daily quotas. Live-test authorization and safety checks remain active."
            >
              <div className="grid gap-4 md:grid-cols-3">
                {([
                  ["maxRecipientsPerCampaign", "Max recipients per campaign", QR_SETTINGS_LIMITS.maxRecipientsPerCampaign.min, QR_SETTINGS_LIMITS.maxRecipientsPerCampaign.max],
                  ["sendIntervalSeconds", "Sending interval (seconds)", QR_SETTINGS_LIMITS.sendIntervalSeconds.min, QR_SETTINGS_LIMITS.sendIntervalSeconds.max],
                  ["maxRecipientsPerDay", "Daily limit per connection", QR_SETTINGS_LIMITS.maxRecipientsPerDay.min, QR_SETTINGS_LIMITS.maxRecipientsPerDay.max],
                ] as const).map(([key, label, min, max]) => (
                  <div key={key} className="space-y-2">
                    <Label htmlFor={key}>{label}</Label>
                    <Input
                      id={key}
                      type="number"
                      min={min}
                      max={max}
                      step={1}
                      disabled={qrLoading || qrSaving}
                      value={qrSettings[key]}
                      onChange={e => setQrSettings(previous => ({
                        ...previous,
                        [key]: Number(e.target.value),
                      }))}
                    />
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Live testing remains limited to two opted-in recipients.
                Uncertain sends are never automatically retried.
                Authorized test phone configuration remains server-controlled.
              </p>
              {qrError && <p role="alert" className="text-sm text-red-600">{qrError}</p>}
              {qrSuccess && <p role="status" className="text-sm text-green-700">{qrSuccess}</p>}
              <Button
                disabled={qrLoading || qrSaving ||
!isValidQrSettings(qrSettings)}
                onClick={() => void saveQrSettings()}
              >
                <Save className="mr-2 h-4 w-4" />
                {qrSaving ? "Saving..." : "Save QR Settings"}
              </Button>
            </Section>
          )}

          {activeTab === "whatsapp" && (
            <Section
              title="WhatsApp Configuration"
              description="Manage WhatsApp Business connections for organizations."
            >
              <div className="flex items-start gap-3 rounded-lg border p-4">
                <Building2 className="mt-1 h-5 w-5 text-green-600" />
                <div className="flex-1">
                  <h3 className="font-medium">Organization WhatsApp Accounts</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    WhatsApp accounts and phone number configurations are
                    managed through each organization. Existing credentials
                    remain in the backend.
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">
                <a href="/admin/organizations">
                  Manage Organizations
                  <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </div>
            </Section>
          )}

          {activeTab === "webhooks" && (
            <Section
              title="Webhooks & API"
              description="Integration information and webhook configuration."
            >
              <Field
                label="WhatsApp Webhook Endpoint"
                value="/api/whatsapp/webhook"
                hint="Example path only. Confirm the actual mounted backend route before configuring Meta."
              />

              <div className="rounded-lg border p-4 text-sm text-muted-foreground">
                Access tokens, app secrets, and webhook verification tokens
                must be managed securely on the server. They should never be
                exposed in the browser.
              </div>

              <Button disabled>Test Webhook Connection</Button>
            </Section>
          )}

          {activeTab === "security" && (
            <Section
              title="Security & Permissions"
              description="Access management for platform and organization users."
            >
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <ShieldCheck className="mb-3 h-5 w-5 text-green-600" />
                  <h3 className="font-medium">Super Admin</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Platform-wide administration and organization management.
                  </p>
                </div>

                <div className="rounded-lg border p-4">
                  <Building2 className="mb-3 h-5 w-5 text-green-600" />
                  <h3 className="font-medium">Organization Access</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Organization-scoped access to contacts, campaigns, and
                    WhatsApp accounts.
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">
                <a href="/admin/organizations">
                  Manage Organizations
                  <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </div>
            </Section>
          )}

          {activeTab === "notifications" && (
            <ComingSoon
              title="Notifications"
              description="Campaign completion, delivery failures, and operational alerts."
            />
          )}

          {activeTab === "billing" && (
            <ComingSoon
              title="Billing & Subscription"
              description="Organization subscriptions, usage, and invoices."
            />
          )}

          {activeTab === "logs" && <ActivityLogs />}
        </main>
      </div>
    </div>
  );
}
