"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const PAGE_SIZES = [10, 25, 50] as const;

const ROLE_LABELS: Record<UserRole, string> = {
  "super-admin": "Super Admin",
  "organization-admin": "Organization Admin",
  "campaign-manager": "Campaign Manager",
  viewer: "Viewer",
};

const STATUS_STYLES: Record<UserStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  inactive: "bg-zinc-50 text-zinc-600 border-zinc-200",
  suspended: "bg-red-50 text-red-700 border-red-200",
};

function getOrganizationName(user: User) {
  if (!user.organization) return "Platform";

  if (typeof user.organization === "string") {
    return user.organization;
  }

  return user.organization.name;
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUsersPage() {
  const router = useRouter();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [nextStatus, setNextStatus] = useState<UserStatus>("active");
  const [savingStatus, setSavingStatus] = useState(false);

  const loadUsers = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const result = await userApi.list();
      setUsers(result.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load users.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const startLoading = Promise.resolve().then(() => loadUsers());

    void startLoading;
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !term ||
        user.name.toLowerCase().includes(term) ||
        user.email.toLowerCase().includes(term) ||
        user.phone?.toLowerCase().includes(term) ||
        getOrganizationName(user).toLowerCase().includes(term);

      const matchesRole = roleFilter === "all" || user.role === roleFilter;

      const matchesStatus =
        statusFilter === "all" || user.status === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));

  const currentPage = Math.min(page, totalPages);

  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const counts = useMemo(
    () => ({
      total: users.length,
      active: users.filter((user) => user.status === "active").length,
      inactive: users.filter((user) => user.status === "inactive").length,
      suspended: users.filter((user) => user.status === "suspended").length,
    }),
    [users],
  );

  function openStatusDialog(user: User) {
    if (user.role === "super-admin") return;

    setSelectedUser(user);
    setNextStatus(user.status === "active" ? "suspended" : "active");
  }

  async function confirmStatusChange() {
    if (!selectedUser || savingStatus) return;

    setSavingStatus(true);
    setError("");

    try {
      const updatedUser = await userApi.changeStatus(
        selectedUser._id,
        nextStatus,
      );

      setUsers((previous) =>
        previous.map((user) =>
          user._id === selectedUser._id
            ? { ...user, ...updatedUser.user }
            : user,
        ),
      );

      setSelectedUser(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update user status.",
      );
    } finally {
      setSavingStatus(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Users
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage platform users, organization access, and roles.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => void loadUsers(true)}
            disabled={refreshing}
          >
            <RefreshCw
              className={`mr-2 size-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>

          <Button onClick={() => router.push("/admin/users/new")}>
            <Plus className="mr-2 size-4" />
            Add User
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Total Users", value: counts.total },
          { label: "Active", value: counts.active },
          { label: "Inactive", value: counts.inactive },
          { label: "Suspended", value: counts.suspended },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-[#E8E8EB] bg-white p-4"
          >
            <p className="text-xs font-medium text-zinc-500">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-900">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E8E8EB] bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#E8E8EB] p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, phone, organization..."
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-[#E8E8EB] bg-white px-3 text-sm text-zinc-700"
          >
            <option value="all">All Roles</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-[#E8E8EB] bg-white px-3 text-sm text-zinc-700"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        {error && (
          <div
            role="alert"
            className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex h-56 items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="size-4 animate-spin" />
            Loading users...
          </div>
        ) : paginatedUsers.length === 0 ? (
          <div className="flex h-56 flex-col items-center justify-center gap-2 text-zinc-500">
            <Users className="size-7 text-zinc-300" />
            <p className="text-sm">No users found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-[#E8E8EB] bg-[#FAFAFB] text-xs font-medium text-zinc-500">
                <tr>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Organization</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#F0F0F2]">
                {paginatedUsers.map((user) => (
                  <tr key={user._id} className="hover:bg-[#FAFAFB]">
                    <td className="px-5 py-4">
                      <p className="font-medium text-zinc-900">{user.name}</p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {user.email}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-zinc-600">
                      {getOrganizationName(user)}
                    </td>

                    <td className="px-5 py-4 text-zinc-600">
                      {ROLE_LABELS[user.role]}
                    </td>

                    <td className="px-5 py-4">
                      {user.role === "super-admin" ? (
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${STATUS_STYLES[user.status]}`}
                        >
                          {user.status}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openStatusDialog(user)}
                          className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium capitalize transition-opacity hover:opacity-70 ${STATUS_STYLES[user.status]}`}
                          title="Change user status"
                        >
                          {user.status}
                        </button>
                      )}
                    </td>

                    <td className="px-5 py-4 text-zinc-500">
                      {formatDate(user.createdAt)}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/admin/users/${user._id}`)}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E8EB] px-4 py-3">
          <p className="text-xs text-zinc-500">
            Showing{" "}
            {filteredUsers.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, filteredUsers.length)} of{" "}
            {filteredUsers.length} users
          </p>

          <div className="flex items-center gap-2">
            <select
              aria-label="Users per page"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
              className="h-8 rounded-md border border-[#E8E8EB] bg-white px-2 text-xs"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft className="size-4" />
            </Button>

            <span className="min-w-12 text-center text-xs text-zinc-600">
              {currentPage} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <AlertDialog
        open={selectedUser !== null}
        onOpenChange={(open) => {
          if (!open && !savingStatus) setSelectedUser(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change user status?</AlertDialogTitle>
            <AlertDialogDescription>
              Change {selectedUser?.name}&apos;s status from{" "}
              {selectedUser?.status} to {nextStatus}?
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={savingStatus}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={savingStatus}
              onClick={(event) => {
                event.preventDefault();
                void confirmStatusChange();
              }}
            >
              {savingStatus ? "Saving..." : "Confirm Change"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
