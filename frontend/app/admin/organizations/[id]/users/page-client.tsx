"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Pencil, Plus, RefreshCw } from "lucide-react";
import { userApi, type User, type UserRole, type UserStatus } from "@/lib/user-api";
import { organizationApi } from "@/lib/organization-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type TeamRole = Exclude<UserRole, "super-admin">;
type FormData = {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: TeamRole;
};

const emptyForm: FormData = {
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "campaign-manager",
};

const roleNames: Record<TeamRole, string> = {
  "organization-admin": "Organization Admin",
  "campaign-manager": "Campaign Manager",
  viewer: "Viewer",
};

const statusStyles: Record<UserStatus, string> = {
  active: "bg-green-100 text-green-700",
  inactive: "bg-gray-100 text-gray-600",
  suspended: "bg-red-100 text-red-700",
};

function belongsToOrganization(user: User, organizationId: string) {
  const org = user.organization;
  return (typeof org === "string" ? org : org?._id) === organizationId;
}

export default function OrganizationUsersPage() {
  const { id } = useParams<{ id: string }>();

  const [organizationName, setOrganizationName] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [resetPasswordDialog, setResetPasswordDialog] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [form, setForm] = useState<FormData>({ ...emptyForm });

  const fetchLoad = useCallback((active: () => boolean = () => true) => {
    return (Promise.all([
        organizationApi.get(id),
        userApi.list(),
      ])).then(async ([organization, response]) => {
      if (!active()) return;
      setOrganizationName(organization.name);
      setUsers(response.users.filter((u) => belongsToOrganization(u, id)));
    }).catch(err => {
      if (!active()) return;
      setError(err instanceof Error ? err.message : "Unable to load users");
    }).finally(() => {
      if (!active()) return;
      setLoading(false);
    });
  }, [id]);

  function load() {
    setLoading(true);
    setError("");
    return fetchLoad();
  }

  const [previousLoadInputs, setPreviousLoadInputs] = useState<readonly unknown[] | null>(null);
  const loadInputs = [id];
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

  const counts = useMemo(() => ({
    total: users.length,
    active: users.filter((u) => u.status === "active").length,
    inactive: users.filter((u) => u.status === "inactive").length,
    suspended: users.filter((u) => u.status === "suspended").length,
  }), [users]);

  function openAdd() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function openEdit(user: User) {
    if (user.role === "super-admin") return;
    setEditingId(user._id);
    setForm({
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      password: "",
      role: user.role,
    });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  async function submitPasswordReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!resetPasswordDialog || saving) return;

    if (newPassword.length < 12 || newPassword.length > 128) {
      setError("Password must contain 12 to 128 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await userApi.resetPassword(resetPasswordDialog._id, newPassword);
      setNotice(`Password reset successfully for ${resetPasswordDialog.name}.`);
      setResetPasswordDialog(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setSaving(false);
    }
  }

  async function saveUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (editingId) {
        await userApi.update(editingId, {
          name: form.name,
          email: form.email,
          phone: form.phone,
          role: form.role,
          organization: id,
        });
        setNotice("User updated successfully.");
      } else {
        await userApi.create({
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password,
          role: form.role,
          organization: id,
        });
        setNotice("User created as inactive. Activate when ready.");
      }
      setShowForm(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save user");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(user: User) {
    if (saving || user.role === "super-admin") return;
    const next: UserStatus = user.status === "active" ? "suspended" : "active";
    if (!window.confirm(
      `${next === "active" ? "Activate" : "Suspend"} ${user.name}?`
    )) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await userApi.changeStatus(user._id, next);
      setNotice(`User ${next === "active" ? "activated" : "suspended"}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to change status");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Link href={`/admin/organizations/${id}`}
        className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900">
        <ArrowLeft className="size-4" /> Back to Organization
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Users & Permissions</h1>
          <p className="mt-1 text-sm text-gray-500">
            {organizationName || "Organization"} · Manage team access
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading || saving}>
            <RefreshCw className="mr-2 size-4" /> Refresh
          </Button>
          <Button onClick={openAdd}>
            <Plus className="mr-2 size-4" /> Add User
          </Button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{notice}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Object.entries(counts).map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-white p-4">
            <p className="text-sm capitalize text-gray-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      {resetPasswordDialog && (
        <form
          onSubmit={(event) => void submitPasswordReset(event)}
          className="space-y-4 rounded-xl border border-amber-200 bg-white p-5"
        >
          <h2 className="text-lg font-semibold">Reset Password</h2>
          <p className="text-sm text-gray-500">
            Set a new password for {resetPasswordDialog.name}
            {" ("}{resetPasswordDialog.email}{")"}.
          </p>

          <label className="block space-y-1 text-sm">
            <span>New Password</span>
            <Input
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={128}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>

          <label className="block space-y-1 text-sm">
            <span>Confirm New Password</span>
            <Input
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={128}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>

          <p className="text-xs text-amber-700">
            Existing sessions may remain active after the password reset.
          </p>

          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Resetting..." : "Reset Password"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setResetPasswordDialog(null);
                setNewPassword("");
                setConfirmPassword("");
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {showForm && (
        <form onSubmit={(event) => void saveUser(event)}
          className="space-y-4 rounded-xl border bg-white p-5">
          <h2 className="text-lg font-semibold">
            {editingId ? "Edit User" : "Add Organization User"}
          </h2>
          <p className="text-sm text-gray-500">
            Organization: {organizationName}. Users cannot be assigned to another organization here.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span>Name</span>
              <Input required minLength={2} value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="space-y-1 text-sm">
              <span>Email</span>
              <Input required type="email" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label className="space-y-1 text-sm">
              <span>Phone</span>
              <Input value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <label className="space-y-1 text-sm">
              <span>Role</span>
              <select className="flex h-9 w-full rounded-md border bg-white px-3"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as TeamRole })}>
                {Object.entries(roleNames).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            {!editingId && (
              <label className="space-y-1 text-sm sm:col-span-2">
                <span>Initial Password (minimum 12 characters)</span>
                <Input required type="password" minLength={12} autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </label>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create User"}
            </Button>
            <Button type="button" variant="outline"
              onClick={() => setShowForm(false)} disabled={saving}>Cancel</Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              {["User", "Role", "Status", "Last Login", "Actions"].map((heading) => (
                <th key={heading} className="whitespace-nowrap p-4">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="p-8 text-center">Loading users...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={5} className="p-8 text-center">No users assigned to this organization.</td></tr>
            ) : users.map((user) => (
              <tr key={user._id} className="border-t hover:bg-gray-50">
                <td className="p-4">
                  <p className="font-medium">{user.name}</p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </td>
                <td className="p-4">{user.role === "super-admin" ? "Super Admin" : roleNames[user.role]}</td>
                <td className="p-4">
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[user.status]}`}>
                    {user.status}
                  </span>
                </td>
                <td className="whitespace-nowrap p-4">
                  {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("en-IN") : "Never"}
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline"
                      onClick={() => openEdit(user)} disabled={saving}>
                      <Pencil className="mr-1 size-3 text-blue-600" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => {
                        setShowForm(false);
                        setResetPasswordDialog(user);
                        setNewPassword("");
                        setConfirmPassword("");
                        setError("");
                        setNotice("");
                      }}
                    >
                      Reset Password
                    </Button>
                    <Button size="sm" variant="outline" disabled={saving}
                      onClick={() => void changeStatus(user)}>
                      {user.status === "active" ? "Suspend" : "Activate"}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        User management is currently restricted to Super Admin accounts.
      </p>
    </div>
  );
}
