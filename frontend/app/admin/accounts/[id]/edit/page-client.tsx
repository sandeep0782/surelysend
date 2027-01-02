"use client";

import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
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
  type WhatsAppAccount,
  type UpdateWhatsAppAccountInput,
} from "@/lib/whatsapp-account-api";

interface PageProps {
  params: Promise<{ id: string }>;
}

type OrganizationOption = {
  _id: string;
  name: string;
  status: string;
};

type FormState = {
  organization: string;
  name: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string;
  verifiedName: string;
  accessToken: string;
};

const INITIAL_FORM: FormState = {
  organization: "",
  name: "",
  wabaId: "",
 phoneNumberId: "",
  displayPhoneNumber: "",
  verifiedName: "",
  accessToken: "",
};

function getOrganizationId(account: WhatsAppAccount): string {
  return typeof account.organization === "string"
    ? account.organization
    : account.organization._id;
}

function EditWhatsAppAccountContent({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();

  const [account, setAccount] = useState<WhatsAppAccount | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState("");

  const fetchLoadData = useCallback((active: () => boolean = () => true) => {
    return (Promise.all([
        whatsAppAccountApi.get(id),
        organizationApi.list(),
      ])).then(async ([accountResult, organizationResult]) => {
      if (!active()) return;
      const loadedAccount = accountResult.account;
      setAccount(loadedAccount);
      setForm({
        organization: getOrganizationId(loadedAccount),
        name: loadedAccount.name,
        wabaId: loadedAccount.wabaId,
        phoneNumberId: loadedAccount.phoneNumberId,
        displayPhoneNumber: loadedAccount.displayPhoneNumber,
        verifiedName: loadedAccount.verifiedName || "",
        accessToken: "",
      });
      setOrganizations(organizationResult);
    }).catch(err => {
      if (!active()) return;
      setError(
        err instanceof Error ? err.message : "Unable to load WhatsApp account.",
      );
    }).finally(() => {
      if (!active()) return;
      setLoading(false);
    });
  }, [id]);

  const [previousLoadDataInputs, setPreviousLoadDataInputs] = useState<readonly unknown[] | null>(null);
  const loadDataInputs = [id];
  if (previousLoadDataInputs === null || loadDataInputs.some((value,index) => !Object.is(value, previousLoadDataInputs[index]))) {
    setPreviousLoadDataInputs(loadDataInputs);
    setLoading(true);
    setError("");
  }

  useEffect(() => {
    let active = true;
    void fetchLoadData(() => active);
    return () => { active = false; };
  }, [fetchLoadData]);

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!account || saving) return;

    if (!form.organization) {
      setError("Please select an organization.");
      return;
    }

    if (!form.name.trim()) {
      setError("Account name is required.");
      return;
    }

    if (!form.wabaId.trim()) {
      setError("WABA ID is required.");
      return;
    }

    if (!form.phoneNumberId.trim()) {
      setError("Phone Number ID is required.");
      return;
    }

    if (!form.displayPhoneNumber.trim()) {
      setError("Display phone number is required.");
      return;
    }

    const organization = organizations.find(
      (item) => item._id === form.organization,
    );

    if (
      !organization ||
      (organization.status !== "active" &&
        form.organization !== getOrganizationId(account))
    ) {
      setError("Please select a valid active organization.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload: UpdateWhatsAppAccountInput = {
        organization: form.organization,
        name: form.name.trim(),
        wabaId: form.wabaId.trim(),
        phoneNumberId: form.phoneNumberId.trim(),
        displayPhoneNumber: form.displayPhoneNumber.trim(),
        verifiedName: form.verifiedName.trim(),
      };

      if (form.accessToken.trim()) {
        payload.accessToken = form.accessToken.trim();
      }

      await whatsAppAccountApi.update(id, payload);

      router.push(`/admin/accounts/${id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update WhatsApp account.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-zinc-500">
        <Loader2 className="size-4 animate-spin" />
        Loading account information...
      </div>
    );
  }

  if (!account) {
    return (
      <div className="w-full min-w-0 space-y-4">
        <h1 className="text-xl font-semibold text-zinc-900">
          Account not available
        </h1>

        <p className="text-sm text-red-600">
          {error || "Unable to find the requested account."}
        </p>

        <Button
          variant="outline"
          onClick={() => router.push("/admin/organizations")}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to Accounts
        </Button>
      </div>
    );
  }

  const currentOrganizationId = getOrganizationId(account);

  const availableOrganizations = organizations.filter(
    (organization) =>
      organization.status === "active" ||
      organization._id === currentOrganizationId,
  );

  return (
    <div className="w-full min-w-0 space-y-6">
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 mb-4"
          onClick={() => router.push(`/admin/accounts/${id}`)}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to Account Details
        </Button>

        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Edit WhatsApp Account
        </h1>

        <p className="mt-1 text-sm text-zinc-500">
          Update WhatsApp Business details and Meta API credentials.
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
                Manage the organization assigned to this WhatsApp account.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="organization">Organization *</Label>

              <select
                id="organization"
                value={form.organization}
                onChange={(event) =>
                  updateField("organization", event.target.value)
                }
                disabled={saving}
                required
                className="h-9 w-full rounded-md border border-[#E8E8EB] bg-white px-3 text-sm text-zinc-800"
              >
                <option value="">Select organization</option>

                {availableOrganizations.map((organization) => (
                  <option
                    key={organization._id}
                    value={organization._id}
                    disabled={organization.status !== "active"}
                  >
                    {organization.name}
                    {organization.status !== "active"
                      ? ` (${organization.status})`
                      : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* WhatsApp Business Details */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-zinc-100">
              <Smartphone className="size-5 text-zinc-700" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                WhatsApp Business Information
              </h2>
              <p className="text-xs text-zinc-500">
                Update the Meta account identifiers and business phone number.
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
                maxLength={120}
                required
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="verifiedName">Verified Business Name</Label>
              <Input
                id="verifiedName"
                value={form.verifiedName}
                onChange={(event) =>
                  updateField("verifiedName", event.target.value)
                }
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
                required
                disabled={saving}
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
                required
                disabled={saving}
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
                required
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Connection Status</Label>
              <Input
                id="status"
                value={
                  account.status.charAt(0).toUpperCase() +
                  account.status.slice(1)
                }
                disabled
                className="bg-zinc-50"
              />
              <p className="text-xs text-zinc-500">
                Connection status is managed separately from account details.
              </p>
            </div>
          </div>
        </section>

        {/* Meta Credentials */}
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
                Replace the existing access token if necessary.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="accessToken">
              New Meta Access Token (Optional)
            </Label>

            <div className="relative">
              <Input
                id="accessToken"
                type={showToken ? "text" : "password"}
                value={form.accessToken}
                onChange={(event) =>
                  updateField("accessToken", event.target.value)
                }
                placeholder="Leave blank to keep existing token"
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

            <p className="text-xs leading-5 text-zinc-500">
              Leave this field blank to keep the existing encrypted token. If
              you enter a new token, the backend will encrypt it and reset the
              connection status to Pending until verification.
            </p>
          </div>
        </section>

        {/* Notice */}
        <section className="rounded-xl border border-[#E8E8EB] bg-[#FAFAFB] p-4">
          <p className="text-sm font-medium text-zinc-800">
            Connection Verification
          </p>
          <p className="mt-1 text-xs leading-5 text-zinc-500">
            Updating account information does not verify the connection with
            Meta. Credential verification will be implemented separately.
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
            onClick={() => router.push(`/admin/accounts/${id}`)}
          >
            Cancel
          </Button>

          <Button type="submit" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving Changes...
              </>
            ) : (
              <>
                <Save className="mr-2 size-4" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function EditWhatsAppAccountPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-zinc-500">
          <Loader2 className="size-4 animate-spin" />
          Loading account editor...
        </div>
      }
    >
      <EditWhatsAppAccountContent params={params} />
    </Suspense>
  );
}
