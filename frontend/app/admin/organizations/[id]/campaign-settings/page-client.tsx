"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import QrConnectionPanel from "@/components/whatsapp/qr-connection-panel";
import { useOrganizationDashboard } from "../organization-dashboard-shell";
import {
  Save,
  Settings2,
  ShieldCheck,
  Loader2,
} from "lucide-react";

type Settings = {
  planCode: string;
  maxRecipientsPerCampaign: number;
  sendIntervalSeconds: number;
  maxRecipientsPerDay: number;
  defaultQrMessageFormat: "image-with-caption" | "product-preview";
};

const limits = {
  maxRecipientsPerCampaign: { min: 1, max: 100000 },
  sendIntervalSeconds: { min: 30, max: 3600 },
  maxRecipientsPerDay: { min: 1, max: 100 },
};

const fields = [
  {
    key: "maxRecipientsPerCampaign",
    label: "Recipients per campaign",
    description: "Maximum recipients allowed in one QR campaign.",
  },
  {
    key: "sendIntervalSeconds",
    label: "Sending interval (seconds)",
    description: "Minimum delay between QR campaign messages.",
  },
  {
    key: "maxRecipientsPerDay",
    label: "Daily recipient limit",
    description: "Maximum QR campaign recipients per day.",
  },
] as const;

function CampaignLimits() {
  const params = useParams();
  const id = String(params.id ?? "");

  const [settings, setSettings] = useState<Settings | null>(null);
  const [organizationName, setOrganizationName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const base = `/api/proxy/organizations/${encodeURIComponent(id)}`;

  const fetchLoad = useCallback((active: () => boolean = () => true) => {
    return (Promise.all([
        fetch(base, { credentials: "include", cache: "no-store" }),
        fetch(`${base}/qr-settings`, {
          credentials: "include",
          cache: "no-store",
        }),
      ])).then(async ([orgResponse, settingsResponse]) => {
      if (!active()) return;
      const orgResult = await orgResponse.json();
      const settingsResult = await settingsResponse.json();
      if (!orgResponse.ok || !settingsResponse.ok) {
        throw new Error(
          settingsResult.message ||
          orgResult.message ||
          "Unable to load settings"
        );
      }
      if (!active()) return;
      setOrganizationName(orgResult.organization?.name || "Organization");
      const current = settingsResult.settings;
      setSettings({
        planCode: current.planCode || "custom",
        maxRecipientsPerCampaign: current.maxRecipientsPerCampaign,
        sendIntervalSeconds: current.sendIntervalSeconds,
        maxRecipientsPerDay: current.maxRecipientsPerDay,
        defaultQrMessageFormat:
          current.defaultQrMessageFormat === "product-preview"
            ? "product-preview"
            : "image-with-caption",
      });
    }).catch(err => {
      if (!active()) return;
      setError(err instanceof Error ? err.message : "Unable to load settings");
    }).finally(() => {
      if (!active()) return;
      setLoading(false);
    });
  }, [base]);

  const [previousLoadInputs, setPreviousLoadInputs] = useState<readonly unknown[] | null>(null);
  const loadInputs = [base];
  if (previousLoadInputs === null || loadInputs.some((value,index) => !Object.is(value, previousLoadInputs[index]))) {
    setPreviousLoadInputs(loadInputs);
    setLoading(true);
    setError("");
  }

  useEffect(() => {
    let active = true;
    void fetchLoad(() => active);
    return () => { active = false; };
  }, [fetchLoad]);

  function updateNumber(
    key: keyof typeof limits,
    value: string
  ) {
    setSettings(previous =>
      previous
        ? { ...previous, [key]: value === "" ? NaN : Number(value) }
        : previous
    );
    setSuccess("");
  }

  const valid = settings !== null &&
    /^[a-z0-9][a-z0-9-]{0,49}$/.test(settings.planCode) &&
    (Object.keys(limits) as Array<keyof typeof limits>).every(key => {
      const value = settings[key];
      const bound = limits[key];

      return Number.isInteger(value) &&
        value >= bound.min &&
        value <= bound.max;
    });

  async function save() {
    if (!settings || !valid || saving) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(`${base}/qr-settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save settings");
      }

      setSuccess("Organization campaign settings saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Settings2 className="h-6 w-6" />
          </div>

          <div>
            <p className="text-sm font-medium text-emerald-700">
              SurelySend / Organization Settings
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              QR Campaign Limits
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {organizationName || "Organization"} — configure QR campaign
              limits for this tenant.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-3 rounded-2xl border bg-white p-16">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading settings...
        </div>
      ) : settings ? (
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              Super Admin Configuration
            </h2>
          </div>

          <div>
            <label htmlFor="planCode" className="mb-2 block text-sm font-medium text-slate-700">
              Plan code
            </label>
            <input
              id="planCode"
              value={settings.planCode}
              onChange={event => {
                setSettings({ ...settings, planCode: event.target.value });
                setSuccess("");
              }}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none"
              placeholder="starter, growth, enterprise or custom"
            />
            <p className="mt-2 text-xs text-slate-500">
              This currently labels the assigned plan. Plan-based automatic
              defaults will be configured separately.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {fields.map(field => {
              const bound = limits[field.key];

              return (
                <div key={field.key}>
                  <label htmlFor={field.key} className="mb-2 block text-sm font-medium text-slate-700">
                    {field.label}
                  </label>
                  <input
                    id={field.key}
                    type="number"
                    min={bound.min}
                    max={bound.max}
                    step={1}
                    value={
                      Number.isNaN(settings[field.key])
                        ? ""
                        : settings[field.key]
                    }
                    onChange={event =>
                      updateNumber(field.key, event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    {field.description} Allowed: {bound.min}–{bound.max}.
                  </p>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-6">
            <h3 className="text-lg font-semibold text-slate-900">
              WhatsApp Message Type
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Select the default format for this organization&apos;s
              future QR WhatsApp campaigns.
            </p>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {[
                {
                  value: "image-with-caption",
                  title: "Image + Caption",
                  description:
                    "Send the full product image with a clickable URL in the caption.",
                },
                {
                  value: "product-preview",
                  title: "Clickable Image",
                  description:
                    "Send a product preview. Tapping its thumbnail opens the product URL.",
                },
              ].map(option => {
                const selected =
                  settings.defaultQrMessageFormat === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSettings({
                        ...settings,
                        defaultQrMessageFormat: option.value as
                          "image-with-caption" | "product-preview",
                      });
                      setSuccess("");
                    }}
                    className={
                      "rounded-xl border-2 p-5 text-left transition " +
                      (selected
                        ? "border-emerald-600 bg-emerald-50"
                        : "border-slate-200 bg-white hover:border-emerald-300")
                    }
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-slate-900">
                        {option.title}
                      </span>
                      <span className={
                        selected
                          ? "text-sm font-semibold text-emerald-700"
                          : "text-sm text-slate-400"
                      }>
                        {selected ? "Selected ✓" : "Select"}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-500">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => void save()}
              disabled={!valid || saving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <Save className="h-4 w-4" />}
              Save QR Campaign Settings
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function CampaignSettingsClient() {
  const organization = useOrganizationDashboard();
  return <div className="space-y-5" key={organization._id}>
    {organization.status === "active" ? <section className="rounded-xl border bg-white p-5">
      <h2 className="mb-4 text-base font-semibold">QR connections</h2>
      <QrConnectionPanel organizationId={organization._id} />
    </section> : <p className="rounded-xl border bg-white p-5 text-sm text-slate-600">QR connection setup is unavailable for inactive organizations.</p>}
    <CampaignLimits />
  </div>;
}
