"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Loader2, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { organizationApi, type Organization } from "@/lib/organization-api";
import { userApi, type UserRole } from "@/lib/user-api";

type FormState = {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  organization: string;
};

const INITIAL_FORM: FormState = {
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "organization-admin",
  organization: "",
};

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: "super-admin", label: "Super Admin" },
  { value: "organization-admin", label: "Organization Admin" },
  { value: "campaign-manager", label: "Campaign Manager" },
  { value: "viewer", label: "Viewer" },
];

export default function NewUserPage() {
  const router = useRouter();

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loadingOrganizations, setLoadingOrganizations] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const isSuperAdmin = form.role === "super-admin";

  useEffect(() => {
    let cancelled = false;

    async function loadOrganizations() {
      try {
        const result = await organizationApi.list();

        if (!cancelled) {
          setOrganizations(
            result.filter((organization) => organization.status === "active"),
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load organizations.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingOrganizations(false);
        }
      }
    }

    void loadOrganizations();

    return () => {
      cancelled = true;
    };
  }, []);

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

    if (saving) return;

    if (form.password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    if (!isSuperAdmin && !form.organization) {
      setError("Please select an organization.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const created = await userApi.create({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
        role: form.role,
        organization: isSuperAdmin ? null : form.organization,
      });

      router.push(`/admin/users/${created.user._id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create user.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/admin/users")}
          className="-ml-2 mb-4 text-zinc-600"
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to Users
        </Button>

        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Add New User
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Create a user account and assign platform permissions.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-7xl space-y-6">
        <div className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-zinc-100">
              <UserPlus className="size-5 text-zinc-700" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                User Information
              </h2>
              <p className="text-xs text-zinc-500">
                Enter the user&apos;s basic details.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="Enter full name"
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
                onChange={(event) => updateField("email", event.target.value)}
                placeholder="user@example.com"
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
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="Enter phone number"
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password *</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(event) =>
                    updateField("password", event.target.value)
                  }
                  placeholder="Minimum 12 characters"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  disabled={saving}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="absolute inset-y-0 right-3 flex items-center text-zinc-500 hover:text-zinc-900"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
              <p className="text-xs text-zinc-500">
                Use a unique password with at least 12 characters.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <h2 className="text-sm font-semibold text-zinc-900">
            Role & Organization
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Define which organization and permissions this user receives.
          </p>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="role">User Role *</Label>
              <select
                id="role"
                value={form.role}
                onChange={(event) =>
                  updateField("role", event.target.value as UserRole)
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
                  updateField("organization", event.target.value)
                }
                disabled={saving || isSuperAdmin || loadingOrganizations}
                required={!isSuperAdmin}
                className="h-9 w-full rounded-md border border-[#E8E8EB] bg-white px-3 text-sm text-zinc-800 disabled:bg-zinc-50"
              >
                <option value="">
                  {isSuperAdmin
                    ? "Platform Level — No Organization"
                    : loadingOrganizations
                      ? "Loading organizations..."
                      : "Select organization"}
                </option>

                {!isSuperAdmin &&
                  organizations.map((organization) => (
                    <option key={organization._id} value={organization._id}>
                      {organization.name}
                    </option>
                  ))}
              </select>
              <p className="text-xs text-zinc-500">
                {isSuperAdmin
                  ? "Super Admin users have platform-level access."
                  : "Only active organizations are available."}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E8EB] bg-[#FAFAFB] p-4">
          <p className="text-sm font-medium text-zinc-800">
            Initial Account Status: Inactive
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            New users cannot sign in until a Super Admin activates their
            account.
          </p>
        </div>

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
            onClick={() => router.push("/admin/users")}
            disabled={saving}
          >
            Cancel
          </Button>

          <Button type="submit" disabled={saving || loadingOrganizations}>
            {saving ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Creating User...
              </>
            ) : (
              <>
                <UserPlus className="mr-2 size-4" />
                Create User
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
