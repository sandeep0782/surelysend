"use client";

import { Mail as EmailSettingsIcon } from "lucide-react";
import OrganizationEmailSettings from "@/components/email/organization-email-settings";


import {
  qrTestRecipientApi,
  type QrTestRecipient,
} from "@/lib/qr-test-recipient-api";

import QrConnectionPanel from "@/components/whatsapp/qr-connection-panel";
import { whatsAppQrApi } from "@/lib/whatsapp-qr-api";
import { organizationApi, type Organization } from "@/lib/organization-api";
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
  { id: "connections", label: "Connections", icon: Smartphone },
  { id: "whatsapp", label: "WhatsApp", icon: Smartphone },
  { id: "email", label: "Email Settings", icon: EmailSettingsIcon },
  { id: "webhooks", label: "Webhooks & API", icon: Webhook },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "logs", label: "Activity Logs", icon: ScrollText },
] as const;

type TabId = (typeof tabs)[number]["id"] | "email";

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


type EligibleTestContact = {
  contactId: string;
  name: string;
  maskedPhone: string;
};

function QrTestRecipientSettings() {
  const [recipient, setRecipient] = useState<QrTestRecipient | null>(null);
  const [contacts, setContacts] = useState<EligibleTestContact[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [userRole, setUserRole] = useState("");
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;

    fetch("/api/proxy/auth/me", {
      credentials: "include",
      cache: "no-store",
    })
      .then(async response => {
        if (!response.ok) throw new Error("Authentication failed");
        return response.json();
      })
      .then(result => {
        if (active) {
          setUserRole(result.user?.role ?? "");
        }
      })
      .catch(() => {
        if (active) setUserRole("");
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => { active = false; };
  }, []);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const query = organizationId.trim();
  const canManageRecipient =
    !authLoading &&
    (
      userRole === "organization-admin" ||
      (userRole === "super-admin" && /^[a-fA-F0-9]{24}$/.test(query))
    );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setRecipient(null);
    setContacts([]);
    setSelectedId("");
    setError("");

    qrTestRecipientApi.get(query || undefined)
      .then(value => {
        if (active) setRecipient(value);
      })
      .catch(err => {
        if (active) setError(
          err instanceof Error ? err.message : "Unable to load recipient"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [query]);

  useEffect(() => {
    let active = true;

    async function loadContacts() {
      try {
        const params = new URLSearchParams();
        if (query) params.set("organization", query);
        if (search.trim()) params.set("search", search.trim());

        const response = await fetch(
          `/api/proxy/qr-test-recipient/eligible-contacts?${params}`,
          { credentials: "include", cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load contacts");
        }

        if (active) setContacts(result.contacts);
      } catch (err) {
        if (active) {
          setContacts([]);
          setError(
            err instanceof Error ? err.message : "Unable to load contacts"
          );
        }
      }
    }

    const timer = setTimeout(() => { void loadContacts(); }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, search]);

  async function save() {
    if (!selectedId) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const saved = await qrTestRecipientApi.update(
        selectedId,
        query || undefined
      );
      setRecipient(saved);
      setMessage("Authorized test contact saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save");
    } finally {
      setSaving(false);
    }
  }

  async function clear() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      await qrTestRecipientApi.clear(query || undefined);
      setRecipient(null);
      setSelectedId("");
      setMessage("Authorized test contact cleared.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to clear");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section
      title="Authorized QR Test Recipient"
      description="Select an existing opted-in, non-suppressed contact for controlled QR testing."
    >
      {userRole === "super-admin" && (
        <div className="space-y-2">
          <Label htmlFor="qr-test-org">Organization ID</Label>
          <Input
            id="qr-test-org"
            value={organizationId}
            onChange={e => setOrganizationId(e.target.value)}
            placeholder="Enter the organization MongoDB ID"
            disabled={saving}
          />
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="qr-test-search">Search eligible contacts</Label>
        <Input
          id="qr-test-search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by contact name or phone"
          disabled={saving}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="qr-test-contact">Select contact</Label>
        <select
          id="qr-test-contact"
          className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
          disabled={saving || loading}
        >
          <option value="">Choose an eligible contact</option>
          {contacts.map(contact => (
            <option key={contact.contactId} value={contact.contactId}>
              {contact.name || "Unnamed"} — {contact.maskedPhone}
            </option>
          ))}
        </select>
      </div>

      {recipient && (
        <div className="rounded-md border p-3 text-sm">
          <p>
            Current recipient: <strong>{recipient.name || "Unnamed"}</strong>
            {" "}({recipient.maskedPhone})
          </p>
          <p className={recipient.eligible ? "text-green-700" : "text-red-600"}>
            {recipient.eligible ? "Eligible" : "No longer eligible"}
          </p>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {message && <p role="status" className="text-sm text-green-700">{message}</p>}

      <div className="flex flex-wrap gap-2">
        <Button
          disabled={saving || loading || !canManageRecipient || !selectedId}
          onClick={() => void save()}
        >
          {saving ? "Saving..." : "Save Test Recipient"}
        </Button>
        <Button
          variant="outline"
          disabled={saving || loading || !canManageRecipient || !recipient}
          onClick={() => void clear()}
        >
          Clear Recipient
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Saving a contact does not send a message or enable live campaigns.
        Existing server-side live-test restrictions remain active.
      </p>
    </Section>
  );
}



function WhatsAppConnectionsSettings({
  selectedOrganizationId,
}: {
  selectedOrganizationId?: string;
}) {
  const [role, setRole] = useState("");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [search, setSearch] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch("/api/proxy/auth/me", {
          credentials: "include",
          cache: "no-store",
        });

        if (!response.ok) throw new Error("Unable to load account");

        const result = await response.json();
        const userRole = result.user?.role ?? "";

        if (!active) return;
        setRole(userRole);

        if (userRole === "super-admin") {
          const items = await organizationApi.list();
          if (!active) return;
          const activeOrganizations = items.filter(
            item => item.status === "active"
          );
          setOrganizations(activeOrganizations);
          if (activeOrganizations.length === 1) {
            setOrganizationId(activeOrganizations[0]._id);
            setSearch(activeOrganizations[0].name);
          }
        }
      } catch (err) {
        if (active) setError(
          err instanceof Error ? err.message : "Unable to load connections"
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, []);

  if (loading) return <p className="text-sm text-muted-foreground">Loading connections...</p>;
  if (error) return <p role="alert" className="text-sm text-red-600">{error}</p>;

  if (role === "super-admin" && selectedOrganizationId) {
    return (
      <QrConnectionPanel
        key={selectedOrganizationId}
        organizationId={selectedOrganizationId}
      />
    );
  }

  if (role === "super-admin") {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="connectionOrganization">Organization</Label>
          <div className="relative">
            <input
              id="connectionOrganization"
              type="search"
              value={search}
              placeholder="Search organization by name..."
              autoComplete="off"
              onFocus={() => setDropdownOpen(true)}
              onChange={event => {
                setSearch(event.target.value);
                setDropdownOpen(true);
                setOrganizationId("");
              }}
              onKeyDown={event => {
                if (event.key === "Escape") setDropdownOpen(false);
              }}
              className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
            />

            {dropdownOpen && (
              <div className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-md border bg-white shadow-lg">
                {organizations
                  .filter(item =>
                    item.name.toLowerCase().includes(search.toLowerCase().trim())
                  )
                  .map(item => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => {
                        setOrganizationId(item._id);
                        setSearch(item.name);
                        setDropdownOpen(false);
                      }}
                      className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-100"
                    >
                      {item.name}
                    </button>
                  ))}

                {organizations.filter(item =>
                  item.name.toLowerCase().includes(search.toLowerCase().trim())
                ).length === 0 && (
                  <p className="px-3 py-2 text-sm text-gray-500">
                    No matching organizations
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {organizationId ? (
          <QrConnectionPanel key={organizationId} organizationId={organizationId} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Select an organization to connect WhatsApp.
          </p>
        )}
      </div>
    );
  }

  return <QrConnectionPanel />;
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId | null>(null);
  const [settingsRole, setSettingsRole] = useState("");
  const [settingsOrganizations, setSettingsOrganizations] = useState<Organization[]>([]);
  const [selectedSettingsOrganization, setSelectedSettingsOrganization] = useState("");
  const [settingsOrgSearch, setSettingsOrgSearch] = useState("");
  const [settingsOrgOpen, setSettingsOrgOpen] = useState(false);
  const [settingsOrgLoading, setSettingsOrgLoading] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<
    "loading" | "connected" | "disconnected" | "pending" | "unknown"
  >("loading");
  const [connectionRefreshKey, setConnectionRefreshKey] = useState(0);
  const [lastHealthyCheck, setLastHealthyCheck] = useState("");
  const [connectedPhone, setConnectedPhone] = useState("");
  const [connectionLastChecked, setConnectionLastChecked] = useState("");


  useEffect(() => {
    if (!settingsRole) return;

    if (settingsRole === "super-admin" && !selectedSettingsOrganization) {
      setConnectionStatus("unknown");
      return;
    }

    let active = true;

    async function refreshConnection() {
      try {
        const organizationId =
          settingsRole === "super-admin"
            ? selectedSettingsOrganization
            : undefined;

        const result = await whatsAppQrApi.list(organizationId);
        if (!active) return;

        const items = [...result.connections].sort((a, b) => {
          const score = (item: typeof a) =>
            (item.status === "connected" ? 10 : 0) +
            (item.displayPhoneNumber?.trim() ? 1 : 0);
          return score(b) - score(a);
        });

        if (items.length === 0) {
          setConnectionStatus("disconnected");
          return;
        }

        const sessions = await Promise.allSettled(
          items.map(item =>
            whatsAppQrApi.status(item._id, organizationId)
          )
        );

        if (!active) return;

        const liveSessions = sessions.flatMap((result, index) =>
          result.status === "fulfilled"
            ? [{
                status: result.value.session.status,
                phone: result.value.session.phone ||
                  items[index].displayPhoneNumber || "",
              }]
            : []
        );

        const connected = liveSessions.find(
          session => session.status === "connected"
        );

        const pending = liveSessions.some(
          session =>
            session.status === "connecting" ||
            session.status === "qr-ready"
        );

        setConnectedPhone(connected?.phone || "");
        setConnectionLastChecked(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );

        if (connected) {
          setLastHealthyCheck(
            new Date().toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          );
          setConnectionStatus("connected");
        } else if (pending) {
          setConnectionStatus("pending");
        } else if (liveSessions.length > 0) {
          setConnectionStatus("disconnected");
        } else {
          setConnectionStatus("unknown");
        }
      } catch {
        if (active) setConnectionStatus("unknown");
      }
    }

    setConnectionStatus("loading");
    setConnectedPhone("");
    setConnectionLastChecked("");
    setLastHealthyCheck("");
    void refreshConnection();

    const interval = setInterval(() => {
      void refreshConnection();
    }, 15000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [settingsRole, selectedSettingsOrganization, connectionRefreshKey]);


  useEffect(() => {
    let active = true;
    async function loadOrganizations() {
      try {
        const response = await fetch("/api/proxy/auth/me", {
          credentials: "include",
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Unable to load account");
        const result = await response.json();
        if (!active) return;
        const role = result.user?.role ?? "";
        setSettingsRole(role);
        if (role === "super-admin") {
          const items = await organizationApi.list();
          if (!active) return;
          const available = items.filter(item => item.status === "active");
          setSettingsOrganizations(available);
          if (available.length === 1) {
            setSelectedSettingsOrganization(available[0]._id);
            setSettingsOrgSearch(available[0].name);
          }
        }
      } catch (error) {
        console.error("Unable to load Settings organizations", error);
      } finally {
        if (active) setSettingsOrgLoading(false);
      }
    }
    void loadOrganizations();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!activeTab) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActiveTab(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [activeTab]);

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

  const availableTabs = tabs.filter(tab =>
    tab.id !== "email" || settingsRole === "super-admin"
  );

  const currentTab = availableTabs.find((tab) => tab.id === activeTab)!;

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

      <div className="space-y-6">
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-green-600" />
            <h2 className="font-semibold">Organization</h2>
          </div>

          {settingsOrgLoading ? (
            <p className="text-sm text-gray-500">Loading organization...</p>
          ) : settingsRole === "super-admin" ? (
            <div className="relative max-w-xl">
              <input
                type="search"
                value={settingsOrgSearch}
                onFocus={() => setSettingsOrgOpen(true)}
                onChange={event => {
                  setSettingsOrgSearch(event.target.value);
                  setSelectedSettingsOrganization("");
                  setSettingsOrgOpen(true);
                }}
                placeholder="Search and select organization..."
                className="h-11 w-full rounded-xl border px-4 text-sm"
                aria-label="Search organization"
              />
              {settingsOrgOpen && (
                <div className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border bg-white shadow-lg">
                  {settingsOrganizations
                    .filter(org => org.name.toLowerCase().includes(
                      settingsOrgSearch.trim().toLowerCase()
                    ))
                    .map(org => (
                      <button
                        key={org._id}
                        type="button"
                        className="block w-full px-4 py-3 text-left text-sm hover:bg-green-50"
                        onClick={() => {
                          setSelectedSettingsOrganization(org._id);
                          setSettingsOrgSearch(org.name);
                          setSettingsOrgOpen(false);
                        }}
                      >
                        {org.name}
                      </button>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-600">
              Your assigned organization
            </p>
          )}
          <p className="mt-3 text-xs text-gray-500">
            Platform-wide settings remain global. WhatsApp connections and email settings use the selected organization.
          </p>
        </div>

        {(settingsRole !== "super-admin" || selectedSettingsOrganization) && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {availableTabs.map(tab => {
              const Icon = tab.icon;

              const descriptions: Record<TabId, string> = {
                general: "Platform preferences",
                connections: "WhatsApp QR sessions",
                whatsapp: "Messaging and campaigns",
                email: "Organization email configuration",
                webhooks: "API and integrations",
                security: "Access and protection",
                notifications: "Operational alerts",
                billing: "Plans and subscriptions",
                logs: "Configuration history",
              };

              const features: Record<TabId, string[]> = {
                general: ["Platform identity", "Timezone & defaults"],
                connections: ["Live session monitoring", "Connection management"],
                whatsapp: ["Campaign preferences", "Messaging controls"],
                email: ["SMTP configuration", "Sender accounts and limits"],
                webhooks: ["Webhook endpoints", "API configuration"],
                security: ["Access settings", "Account protection"],
                notifications: ["Alert preferences", "Notifications"],
                billing: ["Subscription settings", "Billing information"],
                logs: ["Configuration changes", "Activity history"],
              };

              return (
                <div
                  key={tab.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={event => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setActiveTab(tab.id);
                    }
                  }}
                  className="group flex h-full min-h-[235px] cursor-pointer flex-col rounded-2xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-green-300 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-600"
                >
                  <div className="mb-3 flex items-start justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-medium text-gray-400 transition group-hover:text-green-700">
                      ↗
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-gray-900">
                    {tab.label}
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    {descriptions[tab.id]}
                  </p>

                  {tab.id === "connections" ? (
                    <div className="mt-3 space-y-1.5 rounded-xl bg-gray-50 p-2.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">Health</span>
                        <span
                          role="status"
                          className={
                            connectionStatus === "connected"
                              ? "font-semibold text-green-700"
                              : connectionStatus === "disconnected"
                                ? "font-semibold text-red-600"
                                : connectionStatus === "pending"
                                  ? "font-semibold text-amber-700"
                                  : "font-medium text-gray-500"
                          }
                        >
                          {connectionStatus === "connected"
                            ? "● Healthy"
                            : connectionStatus === "disconnected"
                              ? "● Disconnected"
                              : connectionStatus === "pending"
                                ? "◌ Connecting"
                                : connectionStatus === "loading"
                                  ? "Checking..."
                                  : "Unavailable"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="shrink-0 text-gray-500">
                          WhatsApp
                        </span>
                        <span className="max-w-[130px] truncate font-mono text-gray-700">
                          {connectedPhone || "—"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="shrink-0 text-gray-500">
                          Last refresh
                        </span>
                        <span className="truncate text-gray-600">
                          {connectionLastChecked || "—"}
                        </span>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={event => {
                            event.stopPropagation();
                            setConnectionRefreshKey(value => value + 1);
                          }}
                          disabled={connectionStatus === "loading"}
                          className="rounded-lg border border-green-200 bg-white px-2.5 py-1 text-[11px] font-medium text-green-700 transition hover:bg-green-50 disabled:opacity-50"
                        >
                          {connectionStatus === "loading"
                            ? "Checking..."
                            : "↻ Refresh Status"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2 rounded-xl bg-gray-50 p-3">
                      {features[tab.id].map(feature => (
                        <div
                          key={feature}
                          className="flex items-center gap-2 text-[11px] text-gray-600"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-green-400" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between pt-3">
                    <span className="text-xs font-semibold text-green-700 group-hover:underline">
                      Open settings
                    </span>
                    <span className="text-sm text-green-700">→</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {settingsRole === "super-admin" && !selectedSettingsOrganization && (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-gray-500">
            Select an organization above to view settings cards.
          </p>
        )}

        {activeTab && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6"
            role="presentation"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setActiveTab(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={availableTabs.find(tab => tab.id === activeTab)?.label ?? "Settings"}
              className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b px-5 py-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    {availableTabs.find(tab => tab.id === activeTab)?.label}
                  </h2>
                  <p className="text-xs text-gray-500">
                    {settingsRole === "super-admin"
                      ? settingsOrganizations.find(
                          org => org._id === selectedSettingsOrganization
                        )?.name || "Selected organization"
                      : "Your organization"}
                    {" · "}SurelySend settings
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={availableTabs.findIndex(tab => tab.id === activeTab) <= 0}
                    onClick={() => {
                      const index = availableTabs.findIndex(tab => tab.id === activeTab);
                      if (index > 0) setActiveTab(availableTabs[index - 1].id);
                    }}
                    className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={availableTabs.findIndex(tab => tab.id === activeTab) >= availableTabs.length - 1}
                    onClick={() => {
                      const index = availableTabs.findIndex(tab => tab.id === activeTab);
                      if (index >= 0 && index < availableTabs.length - 1) {
                        setActiveTab(availableTabs[index + 1].id);
                      }
                    }}
                    className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-40"
                  >
                    Next
                  </button>
                <button
                  type="button"
                  onClick={() => setActiveTab(null)}
                  aria-label="Close settings"
                  className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50"
                >
                  Close
                </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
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

          {activeTab === "connections" && (
            <Section
              title="WhatsApp Connection"
              description="Connect by QR code and view your setup status."
            >
              <WhatsAppConnectionsSettings selectedOrganizationId={selectedSettingsOrganization} />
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
            <QrTestRecipientSettings />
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

          {activeTab === "email" &&
            settingsRole === "super-admin" &&
            selectedSettingsOrganization && (
              <OrganizationEmailSettings
                key={selectedSettingsOrganization}
                organizationId={selectedSettingsOrganization}
              />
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
          </div>
        )}
      </div>
    </div>
  );
}
