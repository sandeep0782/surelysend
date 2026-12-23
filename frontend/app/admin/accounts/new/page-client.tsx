"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MetaAppSelect } from "@/components/meta/meta-app-select";
import {
  fetchMetaBusinessDetails,
  type MetaBusinessDiscovery,
} from "@/lib/meta-business-discovery-api";
import {
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
  Smartphone,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { organizationApi } from "@/lib/organization-api";
import {
  whatsAppAccountApi,
  type CreateWhatsAppAccountInput,
} from "@/lib/whatsapp-account-api";

type OrganizationOption = {
  _id: string;
  name: string;
  status: string;
};

type FormState = {
  organization: string;
  metaAppConnection: string;
  name: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string;
  verifiedName: string;
  accessToken: string;
};

const INITIAL_FORM: FormState = {
  organization: "",
  metaAppConnection: "",
  name: "",
  wabaId: "",
  phoneNumberId: "",
  displayPhoneNumber: "",
  verifiedName: "",
  accessToken: "",
};

export default function AddWhatsAppAccountPage() {
  const router = useRouter();

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([]);

  const [loadingOrganizations, setLoadingOrganizations] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [businessPortfolioId, setBusinessPortfolioId] =
    useState("");

  const [metaDiscovery, setMetaDiscovery] =
    useState<MetaBusinessDiscovery | null>(null);

  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [error, setError] = useState("");

  const loadOrganizations = useCallback(async () => {
    setLoadingOrganizations(true);

    try {
      const result = await organizationApi.list();

      // The existing Organization API helper returns an array.
      const activeOrganizations = result.filter(
        (organization) => organization.status === "active",
      );

      setOrganizations(activeOrganizations);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load organizations.",
      );
    } finally {
      setLoadingOrganizations(false);
    }
  }, []);

  useEffect(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  function updateField<K extends keyof FormState>(
    field: K,
    value: FormState[K],
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError("");
  }

  async function handleFetchMeta() {
    if (
      !form.organization ||
      !form.metaAppConnection ||
      !businessPortfolioId.trim()
    ) {
      setError("Select an organization, Meta App and Business Portfolio ID.");
      return;
    }

    setFetchingMeta(true);
    setError("");
    setMetaDiscovery(null);

    try {
      const result = await fetchMetaBusinessDetails(
        form.organization,
        form.metaAppConnection,
        businessPortfolioId.trim(),
      );

      setMetaDiscovery(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to fetch Meta Business details.",
      );
    } finally {
      setFetchingMeta(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    if (!form.organization) {
      setError("Please select an organization.");
      return;
    }

    if (!form.metaAppConnection) {
      setError("Please select a Meta App connection.");
      return;
    }

    if (!form.name.trim()) {
      setError("Account name is required.");
      return;
    }

    if (!form.wabaId.trim()) {
      setError("WhatsApp Business Account ID is required.");
      return;
    }

    if (!form.phoneNumberId.trim()) {
      setError("Phone Number ID is required.");
      return;
    }

    if (!form.displayPhoneNumber.trim()) {
      setError("WhatsApp display phone number is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload: CreateWhatsAppAccountInput = {
        organization: form.organization,
        metaAppConnection: form.metaAppConnection,
        name: form.name.trim(),
        wabaId: form.wabaId.trim(),
        phoneNumberId: form.phoneNumberId.trim(),
        displayPhoneNumber: form.displayPhoneNumber.trim(),
      };

      if (form.verifiedName.trim()) {
        payload.verifiedName = form.verifiedName.trim();
      }

      if (form.accessToken.trim()) {
        payload.accessToken = form.accessToken.trim();
      }

      const result = await whatsAppAccountApi.create(payload);

      router.push(`/admin/accounts/${result.account._id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create WhatsApp account.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Page Header */}
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 mb-4"
          onClick={() => router.push("/admin/organizations")}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to WhatsApp Accounts
        </Button>

        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Add WhatsApp Account
        </h1>

        <p className="mt-1 text-sm text-zinc-500">
          Register a WhatsApp Business account and assign it to an organization.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="w-full space-y-6">
        {/* Organization */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-zinc-100">
              <Building2 className="size-5 text-zinc-700" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Organization
              </h2>
              <p className="text-xs text-zinc-500">
                Select the organization that owns this WhatsApp account.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="organization">Organization *</Label>

              <select
                id="organization"
                value={form.organization}
                onChange={(event) => {
                  setForm({
                    ...INITIAL_FORM,
                    organization: event.target.value,
                  });
                  setMetaDiscovery(null);
                  setBusinessPortfolioId("");
                  setError("");
                }}
                disabled={loadingOrganizations || saving || fetchingMeta}
                required
                className="h-9 w-full rounded-md border border-[#E8E8EB] bg-white px-3 text-sm text-zinc-800 disabled:bg-zinc-50"
              >
                <option value="">
                  {loadingOrganizations
                    ? "Loading organizations..."
                    : "Select organization"}
                </option>

                {organizations.map((organization) => (
                  <option key={organization._id} value={organization._id}>
                    {organization.name}
                  </option>
                ))}
              </select>

              <p className="text-xs text-zinc-500">
                Only active organizations can register WhatsApp accounts.
              </p>
            </div>
          </div>
        </section>

        {/* Meta Business Discovery */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <h2 className="mb-4 text-sm font-semibold">
            Fetch WhatsApp Accounts from Meta
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <MetaAppSelect
              organizationId={form.organization}
              value={form.metaAppConnection}
              disabled={saving || fetchingMeta}
              onChange={value => {
                setForm({
                  ...INITIAL_FORM,
                  organization: form.organization,
                  metaAppConnection: value,
                });
                setBusinessPortfolioId("");
                setMetaDiscovery(null);
                setError("");
              }}
            />

            <div className="space-y-2">
              <Label>Meta Business Portfolio ID</Label>
              <Input
                value={businessPortfolioId}
                disabled={fetchingMeta || saving}
                onChange={(e) => {
                  setBusinessPortfolioId(e.target.value);
                  setMetaDiscovery(null);
                }}
                placeholder="Enter Business Portfolio ID"
              />
            </div>
          </div>

          <Button
            type="button"
            className="mt-4"
            disabled={fetchingMeta || saving}
            onClick={handleFetchMeta}
          >
            {fetchingMeta ? "Fetching..." : "Fetch from Meta"}
          </Button>

          {metaDiscovery && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium">
                {metaDiscovery.businessName} — {metaDiscovery.totalWabas} WABAs
              </p>

              {metaDiscovery.whatsappAccounts.map((waba) =>
                waba.phoneNumbers.map((phone) => (
                  <button
                    key={phone.phoneNumberId}
                    type="button"
                    className="block w-full rounded-md border p-3 text-left text-sm hover:bg-zinc-50"
                    onClick={() => {
                      setForm((previous) => ({
                        ...previous,
                        name: waba.wabaName || previous.name,
                        wabaId: waba.wabaId,
                        phoneNumberId: phone.phoneNumberId,
                        displayPhoneNumber: phone.displayPhoneNumber || "",
                        verifiedName: phone.verifiedName || "",
                      }));
                      setError("");
                    }}
                  >
                    <strong>{phone.displayPhoneNumber}</strong>
                    <div>{waba.wabaName}</div>
                    <div className="text-xs text-zinc-500">
                      WABA: {waba.wabaId} | Quality: {phone.qualityRating}
                    </div>
                  </button>
                )),
              )}
            </div>
          )}
        </section>
        {/* WhatsApp Business Details */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-zinc-100">
              <Smartphone className="size-5 text-zinc-700" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                WhatsApp Business Details
              </h2>
              <p className="text-xs text-zinc-500">
                Enter the identifiers associated with your Meta WhatsApp Cloud
                API account.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Account Name *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="e.g. MYSMME WhatsApp"
                maxLength={120}
                required
                disabled={saving}
              />
              <p className="text-xs text-zinc-500">
                Internal name used to identify this account in SurelySend.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="verifiedName">Verified Business Name</Label>
              <Input
                id="verifiedName"
                value={form.verifiedName}
                onChange={(event) =>
                  updateField("verifiedName", event.target.value)
                }
                placeholder="e.g. MYSMME"
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="wabaId">
                WhatsApp Business Account ID (WABA ID) *
              </Label>
              <Input
                id="wabaId"
                value={form.wabaId}
                onChange={(event) => updateField("wabaId", event.target.value)}
                placeholder="Enter Meta WABA ID"
                required
                disabled={saving}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumberId">Phone Number ID *</Label>
              <Input
                id="phoneNumberId"
                value={form.phoneNumberId}
                onChange={(event) =>
                  updateField("phoneNumberId", event.target.value)
                }
                placeholder="Enter Meta Phone Number ID"
                required
                disabled={saving}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="displayPhoneNumber">
                WhatsApp Display Phone Number *
              </Label>
              <Input
                id="displayPhoneNumber"
                type="tel"
                value={form.displayPhoneNumber}
                onChange={(event) =>
                  updateField("displayPhoneNumber", event.target.value)
                }
                placeholder="e.g. +91 9876543210"
                required
                disabled={saving}
              />
            </div>
          </div>
        </section>

        {/* Access Token */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-zinc-100">
              <KeyRound className="size-5 text-zinc-700" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Meta API Credentials
              </h2>
              <p className="text-xs text-zinc-500">
                Add the Meta access token to prepare this account for connection
                verification.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="accessToken">Meta Access Token (Optional)</Label>

            <div className="relative">
              <Input
                id="accessToken"
                type={showToken ? "text" : "password"}
                value={form.accessToken}
                onChange={(event) =>
                  updateField("accessToken", event.target.value)
                }
                placeholder="Paste your Meta WhatsApp Cloud API access token"
                autoComplete="off"
                spellCheck={false}
                disabled={saving}
                className="pr-12"
              />

              <button
                type="button"
                onClick={() => setShowToken((previous) => !previous)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                aria-label={
                  showToken ? "Hide access token" : "Show access token"
                }
              >
                {showToken ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>

            <p className="text-xs text-zinc-500">
              The token is encrypted on the backend before being saved. It will
              not be returned by the account API.
            </p>
          </div>
        </section>

        {/* Status Notice */}
        <section className="rounded-xl border border-[#E8E8EB] bg-[#FAFAFB] p-4">
          <p className="text-sm font-medium text-zinc-800">
            Initial Account Status: Pending
          </p>
          <p className="mt-1 text-xs leading-5 text-zinc-500">
            After saving, the account will remain pending until its Meta
            credentials and phone number are verified. Registering an account
            does not automatically enable message sending.
          </p>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => router.push("/admin/organizations")}
          >
            Cancel
          </Button>

          <Button type="submit" disabled={saving || loadingOrganizations || fetchingMeta}>
            {saving ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Creating Account...
              </>
            ) : (
              <>
                <Save className="mr-2 size-4" />
                Create WhatsApp Account
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
