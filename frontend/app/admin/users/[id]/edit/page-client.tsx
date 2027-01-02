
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
  Loader2,
  Save,
  Shield,
  UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  organizationApi,
  type Organization,
} from "@/lib/organization-api";

import {
  userApi,
  type User,
  type UserRole,
  type UpdateUserInput,
} from "@/lib/user-api";

interface PageProps {
  params: Promise<{ id: string }>;
}

type FormState = {
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  organization: string;
};

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: "super-admin", label: "Super Admin" },
  { value: "organization-admin", label: "Organization Admin" },
  { value: "campaign-manager", label: "Campaign Manager" },
  { value: "viewer", label: "Viewer" },
];

const INITIAL_FORM: FormState = {
  name: "",
  email: "",
  phone: "",
  role: "viewer",
  organization: "",
};

function getOrganizationId(user: User): string {
  if (!user.organization) return "";

  if (typeof user.organization === "string") {
    return user.organization;
  }

  return user.organization._id;
}

function EditUserContent({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [organizations, setOrganizations] = useState<Organization[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isSuperAdmin = form.role === "super-admin";

  const fetchLoadData = useCallback((active: () => boolean = () => true) => {
    return (Promise.all([
        userApi.get(id),
        organizationApi.list(),
      ])).then(async ([userResult, organizationResult]) => {
      if (!active()) return;
      const loadedUser = userResult.user;
      setUser(loadedUser);
      setForm({
        name: loadedUser.name,
        email: loadedUser.email,
        phone: loadedUser.phone || "",
        role: loadedUser.role,
        organization: getOrganizationId(loadedUser),
      });
      setOrganizations(organizationResult);
    }).catch(err => {
      if (!active()) return;
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load user information.",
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
      ...(field === "role" && value === "super-admin"
        ? { organization: "" }
        : {}),
    }));

    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || saving) return;

    if (!form.name.trim()) {
      setError("Full name is required.");
      return;
    }

    if (!form.email.trim()) {
      setError("Email address is required.");
      return;
    }

    if (!isSuperAdmin && !form.organization) {
      setError("Please select an organization.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload: UpdateUserInput = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        role: form.role,
        organization: isSuperAdmin ? null : form.organization,
      };

      await userApi.update(id, payload);

      router.push(`/admin/users/${id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update user.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-zinc-500">
        <Loader2 className="size-4 animate-spin" />
        Loading user information...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w-full min-w-0 space-y-4">
        <h1 className="text-xl font-semibold text-zinc-900">
          User not available
        </h1>

        <p className="text-sm text-red-600">
          {error || "Unable to find the requested user."}
        </p>

        <Button
          variant="outline"
          onClick={() => router.push("/admin/users")}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to Users
        </Button>
      </div>
    );
  }

  const availableOrganizations = organizations.filter(
    (organization) =>
      organization.status === "active" ||
      organization._id === getOrganizationId(user),
  );

  return (
    <div className="w-full min-w-0 space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-4 text-zinc-600"
          onClick={() => router.push(`/admin/users/${id}`)}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to User Details
        </Button>

        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Edit User
        </h1>

        <p className="mt-1 text-sm text-zinc-500">
          Update user information, role, and organization assignment.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="w-full space-y-6">
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-zinc-100">
              <UserRound className="size-5 text-zinc-700" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                User Information
              </h2>
              <p className="text-xs text-zinc-500">
                Update the user&apos;s personal details.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) =>
                  updateField("name", event.target.value)
                }
                required
                maxLength={120}
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(event) =>
                  updateField("email", event.target.value)
                }
                required
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                value={form.phone}
                onChange={(event) =>
                  updateField("phone", event.target.value)
                }
                placeholder="Enter phone number"
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Account Status</Label>
              <Input
                id="status"
                value={
                  user.status.charAt(0).toUpperCase() +
                  user.status.slice(1)
                }
                disabled
                className="bg-zinc-50 capitalize"
              />
              <p className="text-xs text-zinc-500">
                Change account status from the User Details page.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-zinc-100">
              <Shield className="size-5 text-zinc-700" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Role & Organization
              </h2>
              <p className="text-xs text-zinc-500">
                Manage the user&apos;s access permissions.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="role">User Role *</Label>

              <select
                id="role"
                value={form.role}
                onChange={(event) =>
                  updateField(
                    "role",
                    event.target.value as UserRole,
                  )
                }
                disabled={saving}
                className="h-9 w-full rounded-md border border-[#E8E8EB] bg-white px-3 text-sm text-zinc-800"
              >
                {ROLE_OPTIONS.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="organization">Organization *</Label>

              <select
                id="organization"
                value={isSuperAdmin ? "" : form.organization}
                onChange={(event) =>
                  updateField(
                    "organization",
                    event.target.value,
                  )
                }
                disabled={saving || isSuperAdmin}
                required={!isSuperAdmin}
                className="h-9 w-full rounded-md border border-[#E8E8EB] bg-white px-3 text-sm text-zinc-800 disabled:bg-zinc-50"
              >
                <option value="">
                  {isSuperAdmin
                    ? "Platform Level — No Organization"
                    : "Select organization"}
                </option>

                {!isSuperAdmin &&
                  availableOrganizations.map((organization) => (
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

              <p className="text-xs text-zinc-500">
                {isSuperAdmin
                  ? "Super Admin users have platform-level access."
                  : "Only active organizations can be assigned."}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#E8E8EB] bg-[#FAFAFB] p-4">
          <p className="text-sm font-medium text-zinc-800">
            Password & Account Security
          </p>

          <p className="mt-1 text-xs text-zinc-500">
            The existing password will remain unchanged.
            Password reset functionality will be added separately.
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

        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => router.push(`/admin/users/${id}`)}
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

export default function EditUserPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-zinc-500">
          <Loader2 className="size-4 animate-spin" />
          Loading user editor...
        </div>
      }
    >
      <EditUserContent params={params} />
    </Suspense>
  );
}
