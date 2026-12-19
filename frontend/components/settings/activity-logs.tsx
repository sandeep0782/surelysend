"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getActivityLogs,
  type ActivityLog,
} from "@/lib/activity-logs-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Download, RefreshCw } from "lucide-react";

const PAGE_SIZE = 20;

export default function ActivityLogs() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [selectedLog, setSelectedLog] = useState<ActivityLog | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [action, setAction] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [exporting, setExporting] = useState(false);

  const refresh = useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;

    getActivityLogs({
      page,
      limit: PAGE_SIZE,
      action,
      resourceType,
      fromDate,
      toDate,
    })
      .then((data) => {
        if (!active) return;

        setLogs(data.logs);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
        setError("");
      })
      .catch((err) => {
        if (!active) return;

        setLogs([]);
        setError(
          err instanceof Error ? err.message : "Unable to load logs"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, action, resourceType, fromDate, toDate, refreshKey]);

  function updateAction(value: string) {
    setLoading(true);
    setAction(value);
    setPage(1);
  }

  function updateResource(value: string) {
    setLoading(true);
    setResourceType(value);
    setPage(1);
  }

  function clearFilters() {
    setLoading(true);
    setAction("");
    setResourceType("");
    setFromDate("");
    setToDate("");
    setPage(1);
    refresh();
  }

  function updateFromDate(value: string) {
    setLoading(true);
    setFromDate(value);
    setPage(1);
  }

  function updateToDate(value: string) {
    setLoading(true);
    setToDate(value);
    setPage(1);
  }

  async function exportCsv() {
    if (exporting) return;

    setExporting(true);
    setError("");

    try {
      const batchSize = 100;
      const maxRecords = 10000;
      const filters = { action, resourceType, fromDate, toDate };

      const first = await getActivityLogs({
        ...filters,
        page: 1,
        limit: batchSize,
      });

      const expectedTotal = first.pagination.total;

      if (expectedTotal > maxRecords) {
        throw new Error(
          `Export contains ${expectedTotal} records. Narrow the date range to 10,000 records or fewer.`
        );
      }

      const allLogs: ActivityLog[] = [...first.logs];

      for (let nextPage = 2;
        nextPage <= first.pagination.totalPages;
        nextPage++) {
        const result = await getActivityLogs({
          ...filters,
          page: nextPage,
          limit: batchSize,
        });

        if (result.pagination.total !== expectedTotal) {
          throw new Error(
            "Activity logs changed during export. Please retry."
          );
        }

        allLogs.push(...result.logs);
      }

      if (allLogs.length !== expectedTotal) {
        throw new Error(
          "Export could not retrieve all records. Please retry."
        );
      }

      // Protect CSV cells against formula injection in spreadsheet apps.
      const csvCell = (value: unknown): string => {
        let text =
          value === null || value === undefined
            ? ""
            : typeof value === "object"
              ? JSON.stringify(value)
              : String(value);

        if (/^[\\s\\u0000-\\u001f]*[=+@-]/.test(text)) {
          text = "'" + text;
        }

        return '"' + text.replace(/"/g, '""') + '"';
      };

      const headers = [
        "Date & Time (IST)",
        "Administrator",
        "Administrator Email",
        "Action",
        "Resource",
        "Resource ID",
        "Description",
        "Changes",
      ];

      const rows = allLogs.map((log) => [
        new Date(log.createdAt).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
          dateStyle: "medium",
          timeStyle: "short",
        }),
        log.actor?.name ?? "",
        log.actor?.email ?? "",
        log.action,
        log.resourceType,
        log.resourceId ?? "",
        log.description,
        log.changes ?? {},
      ]);

      const csv = [headers, ...rows]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");

      const blob = new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8;",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        `surelysend-activity-logs-${new Date().toISOString().slice(0, 10)}.csv`;

      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to export CSV"
      );
    } finally {
      setExporting(false);
    }
  }

  function changePage(next: number) {
    setLoading(true);
    setPage(next);
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg">Activity Logs</CardTitle>
            <CardDescription className="mt-1">
              Administrative actions and platform audit history.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={exporting || loading}
              onClick={exportCsv}
            >
              <Download className="mr-2 h-4 w-4" />
              {exporting ? "Exporting..." : "Export CSV"}
            </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              refresh();
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="log-action" className="text-sm font-medium">
              Action
            </label>
            <select
              id="log-action"
              value={action}
              onChange={(e) => updateAction(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All actions</option>
              <option value="settings.updated">Settings updated</option>
              <option value="user.created">User created</option>
              <option value="user.updated">User updated</option>
              <option value="user.deleted">User deleted</option>
              <option value="user.status_changed">User status changed</option>
              <option value="organization.created">Organization created</option>
              <option value="organization.updated">Organization updated</option>
              <option value="organization.deleted">Organization deleted</option>
              <option value="organization.status_changed">
                Organization status changed
              </option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="log-resource" className="text-sm font-medium">
              Resource
            </label>
            <select
              id="log-resource"
              value={resourceType}
              onChange={(e) => updateResource(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All resources</option>
              <option value="platform-settings">Platform Settings</option>
              <option value="user">Users</option>
              <option value="organization">Organizations</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <div className="space-y-1">
            <label htmlFor="log-from-date" className="text-sm font-medium">
              From Date
            </label>
            <input
              id="log-from-date"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => updateFromDate(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="log-to-date" className="text-sm font-medium">
              To Date
            </label>
            <input
              id="log-to-date"
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => updateToDate(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>

          <Button
            variant="outline"
            onClick={clearFilters}
            className="h-9"
          >
            Clear Filters
          </Button>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="w-full overflow-x-auto rounded-md border">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-muted/50">
              <tr className="border-b">
                <th className="px-4 py-3 font-medium">Date & Time</th>
                <th className="px-4 py-3 font-medium">Administrator</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Resource</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Details</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    Loading activity logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    No activity logs found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id} className="border-b last:border-0">
                    <td className="whitespace-nowrap px-4 py-3">
                      {new Date(log.createdAt).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">
                        {log.actor?.name || "Unknown user"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {log.actor?.email || ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-muted px-2 py-1 text-xs">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {log.resourceType}
                    </td>
                    <td className="px-4 py-3">
                      {log.description}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedLog(log)}
                      >
                        View Details
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {selectedLog && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedLog(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="activity-details-title"
              className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border bg-background p-6 shadow-2xl"
            >
              <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 id="activity-details-title" className="text-lg font-semibold">
                Activity Details
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedLog(null)}
              >
                Close
              </Button>
            </div>

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">Action</span>
                <p className="font-medium">{selectedLog.action}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Administrator</span>
                <p className="font-medium">
                  {selectedLog.actor?.name || "Unknown user"}
                </p>
              </div>

              <div>
                <span className="text-muted-foreground">Resource</span>
                <p className="font-medium">{selectedLog.resourceType}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Resource ID</span>
                <p className="break-all font-medium">
                  {selectedLog.resourceId || "—"}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-sm font-semibold">Changed Fields</h4>

              {Object.keys(selectedLog.changes || {}).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No field-level changes recorded.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 text-left">Field</th>
                        <th className="px-3 py-2 text-left">Previous</th>
                        <th className="px-3 py-2 text-left">New</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(selectedLog.changes).map(
                        ([field, value]) => {
                          const change =
                            value && typeof value === "object" &&
                            "from" in value && "to" in value
                              ? value as { from: unknown; to: unknown }
                              : { from: null, to: value };

                          const display = (v: unknown) =>
                            v === null || v === undefined
                              ? "—"
                              : typeof v === "object"
                                ? JSON.stringify(v)
                                : String(v);

                          return (
                            <tr key={field} className="border-t">
                              <td className="px-3 py-2 font-medium">
                                {field}
                              </td>
                              <td className="break-all px-3 py-2">
                                {display(change.from)}
                              </td>
                              <td className="break-all px-3 py-2">
                                {display(change.to)}
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {total} records
            {totalPages > 0 ? ` · Page ${page} of ${totalPages}` : ""}
          </p>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={loading || page <= 1}
              onClick={() => changePage(page - 1)}
            >
              Previous
            </Button>

            <Button
              variant="outline"
              size="sm"
              disabled={loading || page >= totalPages}
              onClick={() => changePage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
