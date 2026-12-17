"use client";

import { Suspense, use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Shield,
  Trash2,
  UserRound,
  Building2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import {
  userApi,
  type User,
  type UserRole,
  type UserStatus,
} from "@/lib/user-api";

const ROLE_LABELS: Record<UserRole, string> = {
  "super-admin": "Super Admin",
  "organization-admin": "Organization Admin",
  "campaign-manager": "Campaign Manager",
  viewer: "Viewer",
};

const STATUS_STYLES: Record<UserStatus, string> = {
  active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  inactive: "border-zinc-200 bg-zinc-50 text-zinc-600",
  suspended: "border-red-200 bg-red-50 text-red-700",
};

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getOrganizationName(user: User) {
  if (!user.organization) return "Platform";

  if (typeof user.organization === "string") {
    return user.organization;
  }

  return user.organization.name;
}

interface PageProps {
  params: Promise<{ id: string }>;
}

function UserDetailsContent({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [nextStatus, setNextStatus] = useState<UserStatus>("active");

  const loadUser = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await userApi.get(id);
      setUser(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load user.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(() => loadUser());
  }, [loadUser]);

  function openStatusDialog(status: UserStatus) {
    setNextStatus(status);
    setStatusDialogOpen(true);
  }

  async function changeStatus() {
    if (!user || actionLoading) return;

    setActionLoading(true);
    setError("");

    try {
      const result = await userApi.changeStatus(user._id, nextStatus);
      setUser(result.user);
      setStatusDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to change status.");
    } finally {
      setActionLoading(false);
    }
  }

  async function deleteUser() {
    if (!user || actionLoading || user.status === "active") return;

    setActionLoading(true);
    setError("");

    try {
      await userApi.remove(user._id);
      router.replace("/admin/users");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete user.");
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-zinc-500">
        <Loader2 className="size-4 animate-spin" />
        Loading user details...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w-full min-w-0 space-y-4">
        <h1 className="text-xl font-semibold">User not available</h1>
        <p className="text-sm text-red-600">
          {error || "The requested user could not be found."}
        </p>
        <Button variant="outline" onClick={() => router.push("/admin/users")}>
          <ArrowLeft className="mr-2 size-4" />
          Back to Users
        </Button>
      </div>
    );
  }

  const isSuperAdmin = user.role === "super-admin";

  return (
    <div className="w-full min-w-0 space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-4"
          onClick={() => router.push("/admin/users")}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to Users
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
                {user.name}
              </h1>
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${STATUS_STYLES[user.status]}`}
              >
                {user.status}
              </span>
            </div>
            <p className="mt-1 text-sm text-zinc-500">{user.email}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => router.push(`/admin/users/${id}/edit`)}
            >
              <Pencil className="mr-2 size-4" />
              Edit User
            </Button>

            {!isSuperAdmin && user.status !== "active" && (
              <Button onClick={() => openStatusDialog("active")}>
                Activate User
              </Button>
            )}

            {!isSuperAdmin && user.status === "active" && (
              <Button
                variant="outline"
                onClick={() => openStatusDialog("suspended")}
              >
                Suspend User
              </Button>
            )}

            {!isSuperAdmin && user.status !== "active" && (
              <Button
                variant="outline"
                className="text-red-600 hover:text-red-700"
                onClick={() => setDeleteDialogOpen(true)}
              >
                <Trash2 className="mr-2 size-4" />
                Delete
              </Button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-5 flex items-center gap-2">
            <UserRound className="size-4 text-zinc-500" />
            <h2 className="text-sm font-semibold text-zinc-900">
              Personal Information
            </h2>
          </div>

          <div className="space-y-5">
            <DetailRow
              icon={<UserRound className="size-4" />}
              label="Full Name"
              value={user.name}
            />
            <DetailRow
              icon={<Mail className="size-4" />}
              label="Email Address"
              value={user.email}
            />
            <DetailRow
              icon={<Phone className="size-4" />}
              label="Phone Number"
              value={user.phone || "—"}
            />
          </div>
        </section>

        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <div className="mb-5 flex items-center gap-2">
            <Shield className="size-4 text-zinc-500" />
            <h2 className="text-sm font-semibold text-zinc-900">
              Access & Permissions
            </h2>
          </div>

          <div className="space-y-5">
            <DetailRow
              icon={<Shield className="size-4" />}
              label="Role"
              value={ROLE_LABELS[user.role]}
            />
            <DetailRow
              icon={<Building2 className="size-4" />}
              label="Organization"
              value={getOrganizationName(user)}
            />
            <DetailRow
              icon={<UserRound className="size-4" />}
              label="Account Status"
              value={user.status}
            />
          </div>
        </section>

        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6 lg:col-span-2">
          <div className="mb-5 flex items-center gap-2">
            <CalendarDays className="size-4 text-zinc-500" />
            <h2 className="text-sm font-semibold text-zinc-900">
              Account Activity
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <DetailRow label="Created" value={formatDate(user.createdAt)} />
            <DetailRow
              label="Last Updated"
              value={formatDate(user.updatedAt)}
            />
            <DetailRow
              label="Last Login"
              value={formatDate(user.lastLoginAt)}
            />
          </div>
        </section>
      </div>

      <AlertDialog
        open={statusDialogOpen}
        onOpenChange={(open) => {
          if (!actionLoading) setStatusDialogOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm status change</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to change {user.name}&apos;s status to{" "}
              {nextStatus}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionLoading}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={actionLoading}
              onClick={(event) => {
                event.preventDefault();
                void changeStatus();
              }}
            >
              {actionLoading ? "Updating..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!actionLoading) setDeleteDialogOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {user.name}&apos;s account. This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionLoading}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={actionLoading}
              onClick={(event) => {
                event.preventDefault();
                void deleteUser();
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {actionLoading ? "Deleting..." : "Delete User"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      {icon && <div className="mt-0.5 text-zinc-400">{icon}</div>}
      <div>
        <p className="text-xs text-zinc-500">{label}</p>
        <p className="mt-1 text-sm font-medium text-zinc-900">{value}</p>
      </div>
    </div>
  );
}

export default function UserDetailsPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-zinc-500">
          <Loader2 className="size-4 animate-spin" />
          Loading user details...
        </div>
      }
    >
      <UserDetailsContent params={params} />
    </Suspense>
  );
}
