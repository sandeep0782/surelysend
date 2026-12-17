"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  RefreshCw,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

import { organizationApi } from "@/lib/organization-api";
import type { Organization as ApiOrganization } from "@/lib/organization-api";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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

type Organization = {
  id: string;
  name: string;
  email: string;
  status: "inactive" | "active" | "suspended";
  metaPortfolioConnected: boolean;
  whatsappStatus: "connected" | "pending" | "disconnected" | "error";
  createdAt: string;
};

type StatusFilter = "all" | "inactive" | "active" | "suspended";

function formatDate(value: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function StatusBadge({
  status,
  onClick,
  disabled = false,
}: {
  status: Organization["status"];
  onClick?: () => void;
  disabled?: boolean;
}) {
  const badge = (
    <Badge
      variant="outline"
      className={
        status === "active"
          ? "gap-1.5 border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
          : status === "inactive"
            ? "gap-1.5 border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-600"
            : "gap-1.5 border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"
      }
    >
      <span
        className={`size-1.5 rounded-full ${
          status === "active"
            ? "bg-emerald-500"
            : status === "inactive"
              ? "bg-gray-400"
              : "bg-amber-500"
        }`}
      />
      {status === "active"
        ? "Active"
        : status === "inactive"
          ? "Inactive"
          : "Suspended"}
    </Badge>
  );

  if (!onClick) return badge;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`Change organization status. Current status: ${status}`}
      className="inline-flex cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {badge}
    </button>
  );
}

function TableLoading() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, index) => (
        <TableRow key={index}>
          <TableCell>
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-20 rounded-full" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-24" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto size-7" />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

export default function OrganizationsPage() {
  const router = useRouter();

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Organization | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [statusTarget, setStatusTarget] = useState<Organization | null>(null);

  const [nextStatus, setNextStatus] = useState<Organization["status"] | null>(
    null,
  );

  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const loadOrganizations = useCallback(async (signal?: AbortSignal) => {
    try {
      if (!signal) setRefreshing(true);
      setLoadError("");

      const data = await organizationApi.list();

      if (signal?.aborted) return;

      const mapped: Organization[] = data.map((org: ApiOrganization) => ({
        id: org._id,
        name: org.name ?? "",
        email: org.email ?? "",
        status: org.status ?? "inactive",
        metaPortfolioConnected: org.metaPortfolioConnected ?? false,
        whatsappStatus: org.whatsappStatus ?? "disconnected",
        createdAt: org.createdAt ?? "",
      }));

      setOrganizations(mapped);
    } catch (error) {
      if (signal?.aborted) return;

      setLoadError(
        error instanceof Error ? error.message : "Unable to load organizations",
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        void loadOrganizations(controller.signal);
      }
    });

    return () => controller.abort();
  }, [loadOrganizations]);

  const filteredOrganizations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return organizations.filter((org) => {
      const matchesSearch =
        org.name.toLowerCase().includes(query) ||
        org.email.toLowerCase().includes(query);

      const matchesStatus = status === "all" || org.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [organizations, search, status]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredOrganizations.length / pageSize),
  );
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedOrganizations = filteredOrganizations.slice(
    startIndex,
    startIndex + pageSize,
  );

  const counts = useMemo(
    () => ({
      total: organizations.length,
      active: organizations.filter((org) => org.status === "active").length,
      suspended: organizations.filter((org) => org.status === "suspended")
        .length,
    }),
    [organizations],
  );

  async function handleDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await organizationApi.remove(deleteTarget.id);

      setOrganizations((previous) =>
        previous.filter((org) => org.id !== deleteTarget.id),
      );

      setDeleteTarget(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Unable to delete organization",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleStatusChange() {
    if (!statusTarget || !nextStatus || savingStatus) return;

    setSavingStatus(true);
    setStatusError("");

    try {
      const updated = await organizationApi.changeStatus(
        statusTarget.id,
        nextStatus,
      );

      setOrganizations((previous) =>
        previous.map((org) =>
          org.id === statusTarget.id ? { ...org, status: updated.status } : org,
        ),
      );

      setStatusTarget(null);
      setNextStatus(null);
    } catch (error) {
      setStatusError(
        error instanceof Error
          ? error.message
          : "Unable to change organization status.",
      );
    } finally {
      setSavingStatus(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Page heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[22px] font-semibold tracking-tight text-[#25252B]">
            Organizations
          </h1>
          <p className="text-[13px] text-[#858590]">
            Manage organizations, their status and access.
          </p>
        </div>

        <Link
          href="/admin/organizations/new"
          className={buttonVariants({
            size: "sm",
            className:
              "h-9 gap-2 bg-[#35343D] px-3 text-[12px] font-medium text-white hover:bg-[#24242B]",
          })}
        >
          <Plus className="size-4" />
          New organization
        </Link>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: "Total organizations",
            value: counts.total,
            dot: "bg-[#777783]",
          },
          {
            label: "Active",
            value: counts.active,
            dot: "bg-emerald-500",
          },
          {
            label: "Suspended",
            value: counts.suspended,
            dot: "bg-amber-500",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-[#EAEAEE] bg-white px-4 py-3.5"
          >
            <div className="flex items-center gap-2 text-[12px] text-[#858590]">
              <span className={`size-2 rounded-full ${item.dot}`} />
              {item.label}
            </div>

            <div className="mt-2 text-[25px] font-semibold tracking-tight text-[#25252B]">
              {loading ? <Skeleton className="h-7 w-12" /> : item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Organization table */}
      <div className="overflow-hidden rounded-lg border border-[#EAEAEE] bg-white">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEE] px-4 py-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#A0A0AA]" />

            <Input
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              placeholder="Search organizations..."
              aria-label="Search organizations"
              className="h-9 bg-white pr-9 pl-9 text-[12px]"
            />

            {search && (
              <button
                type="button"
                onClick={() => { setSearch(""); setPage(1); }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-[#9999A3] hover:bg-[#F3F3F5]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as StatusFilter);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="h-9 rounded-md border border-[#EAEAEE] bg-white px-3 text-[12px] text-[#555561] outline-none focus-visible:ring-2 focus-visible:ring-[#B9B2E8]"
            >
              <option value="all">All statuses</option>
              <option value="inactive">Inactive</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>

            <Button
              variant="outline"
              size="icon"
              className="size-9"
              disabled={loading || refreshing}
              onClick={() => void loadOrganizations()}
              aria-label="Refresh organizations"
              title="Refresh organizations"
            >
              <RefreshCw
                className={`size-4 ${refreshing ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </div>

        {/* API error */}
        {loadError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-red-100 bg-red-50 px-4 py-3"
          >
            <div className="flex items-center gap-2 text-[12px] text-red-700">
              <AlertCircle className="size-4 shrink-0" />
              {loadError}
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => void loadOrganizations()}
              disabled={refreshing}
            >
              Retry
            </Button>
          </div>
        )}

        <div className="w-full overflow-x-auto">
          <Table className="min-w-[620px]">
            <TableHeader>
              <TableRow className="border-b border-[#EAEAEE] bg-[#FAFAFB] hover:bg-[#FAFAFB]">
                <TableHead className="h-10 pl-4 text-[11px] font-semibold text-[#777783]">
                  Organization
                </TableHead>
                <TableHead className="h-10 text-[11px] font-semibold text-[#777783]">
                  Status
                </TableHead>
                <TableHead className="h-10 text-[11px] font-semibold text-[#777783]">
                  Meta Portfolio
                </TableHead>
                <TableHead className="h-10 text-[11px] font-semibold text-[#777783]">
                  WhatsApp
                </TableHead>
                <TableHead className="h-10 text-[11px] font-semibold text-[#777783]">
                  Created
                </TableHead>
                <TableHead className="h-10 w-16 pr-4 text-right text-[11px] font-semibold text-[#777783]">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableLoading />
              ) : filteredOrganizations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                      <div className="flex size-11 items-center justify-center rounded-xl bg-[#F5F5F7]">
                        <Building2 className="size-5 text-[#9999A3]" />
                      </div>

                      <div>
                        <p className="text-[13px] font-semibold text-[#35343D]">
                          {organizations.length === 0
                            ? "No organizations yet"
                            : "No matching organizations"}
                        </p>
                        <p className="mt-1 text-[12px] text-[#92929D]">
                          {organizations.length === 0
                            ? "Create your first organization to get started."
                            : "Try changing your search or status filter."}
                        </p>
                      </div>

                      {organizations.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSearch("");
                            setStatus("all");
                            setPage(1);
                          }}
                        >
                          Clear filters
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedOrganizations.map((org) => (
                  <TableRow
                    key={org.id}
                    className="border-b border-[#F0F0F2] transition-colors hover:bg-[#FAFAFC]"
                  >
                    <TableCell className="py-3 pl-4">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEE] bg-[#F7F7F9]">
                          <Building2 className="size-[17px] text-[#777783]" />
                        </div>

                        <div className="min-w-0">
                          <Link
                            href={`/admin/organizations/${org.id}`}
                            className="block truncate text-[12px] font-semibold text-[#303039] hover:text-[#5B50B5] hover:underline"
                          >
                            {org.name}
                          </Link>

                          <p className="mt-0.5 truncate text-[11px] text-[#9999A3]">
                            {org.email || "No email provided"}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <button
                              type="button"
                              aria-label={`Change status for ${org.name}`}
                              className="inline-flex cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
                            />
                          }
                        >
                          <StatusBadge status={org.status} />
                        </DropdownMenuTrigger>

                        <DropdownMenuContent
                          align="start"
                          sideOffset={6}
                          className="w-40"
                        >
                          {(["inactive", "active", "suspended"] as const).map(
                            (option) => (
                              <DropdownMenuItem
                                key={option}
                                disabled={org.status === option}
                                onClick={() => {
                                  setStatusTarget(org);
                                  setNextStatus(option);
                                  setStatusError("");
                                }}
                              >
                                <span
                                  className={`size-2 rounded-full ${
                                    option === "active"
                                      ? "bg-emerald-500"
                                      : option === "inactive"
                                        ? "bg-gray-400"
                                        : "bg-amber-500"
                                  }`}
                                />
                                <span className="capitalize">{option}</span>
                              </DropdownMenuItem>
                            ),
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>

                    <TableCell>
                      <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-medium ${
                        org.metaPortfolioConnected
                          ? "bg-green-50 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}>
                        {org.metaPortfolioConnected ? "Linked" : "Not linked"}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-medium ${
                        org.whatsappStatus === "connected"
                          ? "bg-green-50 text-green-700"
                          : org.whatsappStatus === "pending"
                            ? "bg-amber-50 text-amber-700"
                            : org.whatsappStatus === "error"
                              ? "bg-red-50 text-red-700"
                              : "bg-gray-100 text-gray-600"
                      }`}>
                        {org.whatsappStatus === "connected"
                          ? "Connected"
                          : org.whatsappStatus === "pending"
                            ? "Pending"
                            : org.whatsappStatus === "error"
                              ? "Error"
                              : "Disconnected"}
                      </span>
                    </TableCell>

                    <TableCell className="text-[12px] text-[#777783]">
                      {formatDate(org.createdAt)}
                    </TableCell>

                    <TableCell className="pr-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => router.push(`/admin/organizations/${org.id}`)}
                        >
                          <Eye className="mr-1 size-4" />
                          View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => router.push(`/admin/organizations/${org.id}/edit`)}
                        >
                          <Pencil className="mr-1 size-4" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-red-200 text-red-600 hover:bg-red-50"
                          onClick={() => {
                            setDeleteError("");
                            setDeleteTarget(org);
                          }}
                        >
                          <Trash2 className="mr-1 size-4" />
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEAEE] bg-white px-4 py-3 text-[11px] text-[#92929D]">
          <span>
            {filteredOrganizations.length === 0
              ? "Showing 0 organizations"
              : `Showing ${startIndex + 1}–${Math.min(startIndex + pageSize, filteredOrganizations.length)} of ${filteredOrganizations.length} organizations`}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="organization-page-size">Rows per page</label>
            <select
              id="organization-page-size"
              value={pageSize}
              onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}
              className="h-8 rounded-md border border-[#EAEAEE] bg-white px-2 text-[11px] text-[#555561]"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span className="px-1">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              aria-label="Previous page"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            {Array.from({ length: totalPages }, (_, index) => index + 1)
              .filter(
                (pageNumber) =>
                  pageNumber === 1 ||
                  pageNumber === totalPages ||
                  Math.abs(pageNumber - currentPage) <= 1,
              )
              .map((pageNumber, index, visiblePages) => (
                <span
                  key={pageNumber}
                  className="inline-flex items-center gap-1"
                >
                  {index > 0 && pageNumber - visiblePages[index - 1] > 1 && (
                    <span className="px-1">…</span>
                  )}
                  <Button
                    variant={pageNumber === currentPage ? "default" : "outline"}
                    size="sm"
                    className="size-8 p-0 text-[11px]"
                    aria-label={`Go to page ${pageNumber}`}
                    aria-current={
                      pageNumber === currentPage ? "page" : undefined
                    }
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </Button>
                </span>
              ))}
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              aria-label="Next page"
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Delete confirmation */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null);
            setDeleteError("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete organization?</AlertDialogTitle>

            <AlertDialogDescription>
              Are you sure you want to permanently delete{" "}
              <strong>{deleteTarget?.name}</strong>? This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {deleteTarget?.status === "active" && (
            <p className="text-[12px] text-amber-700">
              This organization is active. Suspend it before attempting
              deletion.
            </p>
          )}

          {deleteError && (
            <p role="alert" className="text-[12px] text-red-600">
              {deleteError}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>

            <AlertDialogAction
              disabled={deleting || deleteTarget?.status !== "suspended"}
              onClick={(event) => {
                event.preventDefault();
                void handleDelete();
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleting && <Loader2 className="mr-2 size-4 animate-spin" />}
              {deleting ? "Deleting..." : "Delete organization"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open && !savingStatus) {
            setStatusTarget(null);
            setNextStatus(null);
            setStatusError("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change organization status?</AlertDialogTitle>

            <AlertDialogDescription>
              Change <strong>{statusTarget?.name}</strong> from{" "}
              <strong className="capitalize">{statusTarget?.status}</strong> to{" "}
              <strong className="capitalize">{nextStatus}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>

          {nextStatus === "suspended" && (
            <p className="text-[12px] text-amber-700">
              Suspending this organization may restrict its access to
              SurelySend.
            </p>
          )}

          {statusError && (
            <p role="alert" className="text-[12px] text-red-600">
              {statusError}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={savingStatus}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={savingStatus}
              onClick={(event) => {
                event.preventDefault();
                void handleStatusChange();
              }}
              className="bg-[#35343D] text-white hover:bg-[#24242B]"
            >
              {savingStatus && <Loader2 className="mr-2 size-4 animate-spin" />}
              {savingStatus ? "Updating..." : "Confirm change"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
