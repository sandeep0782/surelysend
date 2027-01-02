"use client";
import PreviewImage from "next/image";
import { useWorkspaceUser } from "@/components/organization/workspace-context";

import { useEffect, useState } from "react";
import {
  Plus, RefreshCw, Plug, Package, Globe,
  Pencil, History, Search, X, ChevronLeft,
  ChevronRight, Loader2,
} from "lucide-react";

type Organization = {
  _id: string;
  name: string;
  status?: string;
};

type Integration = {
  _id: string;
  name: string;
  provider: string;
  websiteUrl: string;
  apiBaseUrl: string;
  productEndpoint: string;
  authType: string;
  apiKeyHeader: string;
  currency: string;
  status: string;
  connectionStatus: string;
  syncEnabled: boolean;
  syncIntervalMinutes: number;
  syncStatus: string;
  lastSyncedAt?: string;
  lastError?: string;
  hasCredentials?: boolean;
  fieldMapping?: Record<string, string>;
};

type Product = {
  _id: string;
  title: string;
  sku: string;
  brand: string;
  category: string;
  currency: string;
  mrp: number | null;
  sellingPrice: number;
  discountPercentage: number;
  inventory: number | null;
  reservedInventory?: number | null;
  availableInventory?: number | null;
  color?: string;
  fabric?: string;
  occasion?: string;
  season?: string;
  styleId?: string;
  groupId?: string;
  isFeatured?: boolean;
  rating?: number | null;
  reviewCount?: number | null;
  stockStatus?: string;
  marketingEligible?: boolean;
  primaryImage: string;
  productUrl: string;
  status: string;
};

type SyncLog = {
  _id: string;
  status: string;
  totalFetched: number;
  createdCount: number;
  updatedCount: number;
  failedCount: number;
  skippedCount: number;
  triggeredBy: string;
  startedAt?: string;
  errorMessage?: string;
};

const inputClass =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#6757C8] focus:ring-2 focus:ring-[#6757C8]/10";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

const primaryClass =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#4F46A5] px-4 py-2 text-sm font-medium text-white hover:bg-[#433A90] disabled:opacity-50";

const emptyCatalogFilters = {
  brand: "",
  category: "",
  color: "",
  fabric: "",
  occasion: "",
  season: "",
  stock: "",
  eligible: "",
  minPrice: "",
  maxPrice: "",
  minDiscount: "",
};

const defaultForm = {
  name: "",
  provider: "custom",
  websiteUrl: "",
  apiBaseUrl: "",
  productEndpoint: "/products",
  authType: "none",
  apiKeyHeader: "X-API-Key",
  currency: "INR",
  syncIntervalMinutes: 30,
  token: "",
  apiKey: "",
  username: "",
  password: "",
  pagination: "none",
  recordsPath: "",
  pageParam: "page",
  limitParam: "limit",
  mapping: {} as Record<string, string>,
};

const fields = [
  ["externalProductId", "Product ID", "_id"],
  ["title", "Product title", "title"],
  ["sku", "SKU", "metadata.vendorSkuCode"],
  ["slug", "Slug", "slug"],
  ["description", "Description", "description"],
  ["brand", "Brand", "brand"],
  ["category", "Category", "category"],
  ["subcategory", "Subcategory", "subcategory"],
  ["collections", "Collections", "collectionName"],
  ["tags", "Tags", "tags"],
  ["gender", "Gender", "gender"],
  ["currency", "Currency", "currency"],
  ["mrp", "MRP", "mrp"],
  ["sellingPrice", "Selling price", "finalPrice"],
  ["inventory", "Inventory", "inventory"],
  ["reservedInventory", "Reserved Inventory", "reservedInventory"],
  ["availableInventory", "Available Inventory", "availableInventory"],
  ["color", "Color", "color.name"],
  ["fabric", "Fabric", "sareeFabric"],
  ["occasion", "Occasion", "occasion"],
  ["season", "Season", "season.name"],
  ["styleId", "Style ID", "styleId"],
  ["groupId", "Group ID", "groupId"],
  ["isFeatured", "Featured Product", "isFeatured"],
  ["rating", "Rating", "rating"],
  ["reviewCount", "Review Count", "numReviews"],
  ["sourceActive", "Source Active Status", "isActive"],
  ["config_productUrlPattern", "Product URL Pattern", "/products/{slug}"],
  ["images", "Product images", "images"],
  ["primaryImage", "Primary image", "primaryImage"],
  ["videos", "Product videos", "videos"],
  ["productUrl", "Product URL", "productUrl"],
  ["salesQuantity", "Sales quantity", "salesQuantity"],
  ["status", "Published status", "publishStatus"],
 ["sourceCreatedAt", "Created date", "createdAt"],
  ["sourceUpdatedAt", "Updated date", "updatedAt"],
];

async function request<T>(
  path: string,
  method = "GET",
  body?: unknown
): Promise<T> {
  const response = await fetch("/api/proxy" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {}),
  });

  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || "Unable to complete request."
    );
  }

  return (result.data ?? result) as T;
}

function formatDate(value?: string) {
  if (!value) return "Never";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function money(value: number | null, currency = "INR") {
  if (value === null || value === undefined) return "—";

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return currency + " " + value;
  }
}

function Status({ value }: { value: string }) {
  const positive = [
    "active", "connected", "completed",
  ].includes(value);

  const negative = [
    "failed", "archived",
  ].includes(value);

  return (
    <span className={[
      "inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium capitalize",
      positive
        ? "bg-emerald-50 text-emerald-700"
        : negative
          ? "bg-red-50 text-red-700"
          : "bg-gray-100 text-gray-600",
    ].join(" ")}>
      {value.replaceAll("_", " ")}
    </span>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-gray-600">
        {label}
      </span>
      {children}
    </label>
  );
}

export default function ProductIntegrationPanel({
  mode,
}: {
  mode: "integrations" | "catalog";
}) {
  const tenant = useWorkspaceUser();
  const [organizations, setOrganizations] =
    useState<Organization[]>([]);

  const [organizationId, setOrganizationId] = useState("");
  const [integrations, setIntegrations] =
    useState<Integration[]>([]);

  const [selectedIntegration, setSelectedIntegration] =
    useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [historyName, setHistoryName] = useState("");

  const [form, setForm] = useState(defaultForm);
  const [editing, setEditing] = useState<Integration | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [mappingOpen, setMappingOpen] = useState(false);

  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [catalogFilters, setCatalogFilters] =
    useState(emptyCatalogFilters);
  const [appliedFilters, setAppliedFilters] =
    useState(emptyCatalogFilters);
  const [catalogRefresh, setCatalogRefresh] = useState(0);

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const base = "/product-integrations/admin/" + organizationId;

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [tenant];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    if (tenant) setOrganizationId(tenant.organization._id);
  }
  useEffect(() => {
    let cancelled = false;

    if (tenant) {  return; }
    request<Organization[] | { organizations?: Organization[]; items?: Organization[]; data?: Organization[] }>("/organizations")
      .then(result => {
        const items = Array.isArray(result)
          ? result
          : result.organizations ||
            result.items ||
            result.data ||
            [];

        if (!Array.isArray(items)) {
          throw new Error("Unexpected organization response.");
        }

        const active = items.filter(
          (item: Organization) =>
            !item.status || item.status === "active"
        );

        if (!cancelled) {
          setOrganizations(active);
          setOrganizationId(active[0]?._id || "");
        }
      })
      .catch(err => {
        if (!cancelled) setError(err.message);
      });

    return () => { cancelled = true; };
  }, [tenant]);

  async function refreshIntegrations() {
    if (!organizationId) return;

    const items = await request<Integration[]>(base);

    setIntegrations(items);

    setSelectedIntegration(current =>
      items.some(item => item._id === current)
        ? current
        : items[0]?._id || ""
    );
  }

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [organizationId, base];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setIntegrations([]);
    setSelectedIntegration("");
    setProducts([]);
    setLogs([]);
    setHistoryName("");
    setTotal(0);
    setTotalPages(0);
    setPage(1);
    setError("");
    setNotice("");
  }
  useEffect(() => {
    let cancelled = false;

    if (!organizationId) return;

    request<Integration[]>(base)
      .then(items => {
        if (!cancelled) {
          setIntegrations(items);
          setSelectedIntegration(items[0]?._id || "");
        }
      })
      .catch(err => {
        if (!cancelled) setError(err.message);
      });

    return () => { cancelled = true; };
  }, [organizationId, base]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [
    mode, organizationId, selectedIntegration,
    appliedFilters, catalogRefresh,
    base, page, query, status,
  ];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    if (mode === "catalog" && Boolean(organizationId && selectedIntegration)) {
    setLoading(true);
    setProducts([]);
    }
  }
  useEffect(() => {
    if (
      mode !== "catalog" ||
      !organizationId ||
      !selectedIntegration
    ) return;

    let cancelled = false;

    const params = new URLSearchParams({
      page: String(page),
      limit: "25",
      search: query,
      status,
      ...appliedFilters,
    });

    request<{
      items: Product[];
      total: number;
      totalPages: number;
    }>(
      base + "/" + selectedIntegration +
      "/products?" + params.toString()
    )
      .then(result => {
        if (!cancelled) {
          setProducts(result.items);
          setTotal(result.total);
          setTotalPages(result.totalPages);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(err.message);
          setTotal(0);
          setTotalPages(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [
    mode, organizationId, selectedIntegration,
    appliedFilters, catalogRefresh,
    base, page, query, status,
  ]);

  function updateForm<K extends keyof typeof defaultForm>(
    key: K,
    value: (typeof defaultForm)[K]
  ) {
    setForm(current => ({...current, [key]: value}));
  }

  function openForm(item?: Integration) {
    setEditing(item || null);
    setError("");
    setNotice("");
    setMappingOpen(false);

    if (!item) {
      setForm({...defaultForm, mapping: {}});
    } else {
      const mapping = item.fieldMapping || {};

      setForm({
        ...defaultForm,
        name: item.name,
        provider: item.provider,
        websiteUrl: item.websiteUrl,
        apiBaseUrl: item.apiBaseUrl,
        productEndpoint: item.productEndpoint,
        authType: item.authType,
        apiKeyHeader: item.apiKeyHeader || "X-API-Key",
        currency: item.currency || "INR",
        syncIntervalMinutes: item.syncIntervalMinutes || 30,
        pagination: mapping.config_pagination || "none",
        recordsPath: mapping.config_recordsPath || "",
        pageParam: mapping.config_pageParam || "page",
        limitParam: mapping.config_limitParam || "limit",
        mapping: Object.fromEntries(
          Object.entries(mapping).filter(
            ([key]) => !key.startsWith("config_") ||
              key === "config_productUrlPattern"
          )
        ),
      });
    }

    setFormOpen(true);
  }

  async function saveIntegration() {
    if (!organizationId || busy) return;

    setBusy("save");
    setError("");
    setNotice("");

    try {
      const fieldMapping: Record<string, string> = {
        ...form.mapping,
        config_pagination: form.pagination,
        config_pageParam: form.pageParam,
        config_limitParam: form.limitParam,
      };

      if (form.recordsPath.trim()) {
        fieldMapping.config_recordsPath =
          form.recordsPath.trim();
      }

      const body: Record<string, unknown> = {
        name: form.name.trim(),
        provider: form.provider,
        websiteUrl: form.websiteUrl.trim(),
        apiBaseUrl: form.apiBaseUrl.trim(),
        productEndpoint: form.productEndpoint.trim(),
        authType: form.authType,
        apiKeyHeader: form.apiKeyHeader,
        currency: form.currency.toUpperCase(),
        syncIntervalMinutes: form.syncIntervalMinutes,
        fieldMapping,
      };

      if (form.authType === "bearer" && form.token) {
        body.credentials = { token: form.token };
      }

      if (form.authType === "api_key" && form.apiKey) {
        body.credentials = { apiKey: form.apiKey };
      }

      if (
        form.authType === "basic" &&
        (form.username || form.password)
      ) {
        body.credentials = {
          username: form.username,
          password: form.password,
        };
      }

      await request(
        base + (editing ? "/" + editing._id : ""),
        editing ? "PATCH" : "POST",
        body
      );

      setFormOpen(false);
      setForm({...defaultForm, mapping: {}});
      await refreshIntegrations();

      setNotice(
        "Integration saved. Verify the connection before activation."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save."
      );
    } finally {
      setBusy("");
    }
  }

  async function perform(
    item: Integration,
    action: "test" | "activate" | "deactivate" |
      "sync" | "history" | "automatic"
  ) {
    if (busy) return;

    setBusy(item._id + ":" + action);
    setError("");
    setNotice("");

    const path = base + "/" + item._id;

    try {
      if (action === "history") {
        const result = await request<SyncLog[]>(
          path + "/sync-logs"
        );

        setLogs(result);
        setHistoryName(item.name);
        return;
      }

      if (action === "test") {
        await request(path + "/test", "POST", {});
        setNotice("API connection verified successfully.");
      }

      if (action === "activate") {
        await request(path, "PATCH", {
          status: "active",
        });

        setNotice("Integration activated.");
      }

      if (action === "deactivate") {
        await request(path, "PATCH", {
          status: "inactive",
          syncEnabled: false,
        });

        setNotice("Integration deactivated.");
      }

      if (action === "automatic") {
        await request(path, "PATCH", {
          syncEnabled: !item.syncEnabled,
        });

        setNotice(
          item.syncEnabled
            ? "Automatic synchronization disabled."
            : "Automatic synchronization configured."
        );
      }

      if (action === "sync") {
        const result = await request<Pick<SyncLog, "status" | "createdCount" | "updatedCount" | "failedCount" | "errorMessage">>(
          path + "/sync", "POST", {}
        );

        const message =
          "Sync " + result.status +
          ": " + result.createdCount + " created, " +
          result.updatedCount + " updated, " +
          result.failedCount + " failed.";

        if (result.status === "completed") {
          setNotice(message);
        } else {
          setError(message + " " + (result.errorMessage || ""));
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Operation failed."
      );
    } finally {
      try {
        await refreshIntegrations();
      } catch {
        // Preserve the original operation result.
      }

      setBusy("");
    }
  }

  return (
    <div className="space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {mode === "integrations"
              ? "Website Integrations"
              : "Master Product Catalog"}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {mode === "integrations"
              ? "Connect and synchronize external product catalogs."
              : "Manage imported products for omnichannel marketing."}
          </p>
        </div>

        {mode === "integrations" && (
          <button
            className={primaryClass}
            disabled={!organizationId || !!busy}
            onClick={() => openForm()}
          >
            <Plus size={16} /> Add Integration
          </button>
        )}
      </div>

      <div className="grid gap-4 rounded-xl border bg-white p-4 md:grid-cols-2">
        {!tenant && <Field label="Organization">
          <select
            className={inputClass}
            value={organizationId}
            disabled={!!busy || formOpen}
            onChange={e => setOrganizationId(e.target.value)}
          >
            <option value="">Select organization</option>
            {organizations.map(item => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>}

        {mode === "catalog" && (
          <Field label="Website integration">
            <select
              className={inputClass}
              value={selectedIntegration}
              onChange={e => {
                setSelectedIntegration(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Select integration</option>
              {integrations.map(item => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {busy && (
        <div className="flex items-center gap-2 text-sm text-[#4F46A5]">
          <Loader2 size={16} className="animate-spin" />
          Processing request. Please wait.
        </div>
      )}

      {mode === "integrations" && (
        <>
          {integrations.length === 0 && (
            <div className="rounded-xl border border-dashed bg-white p-12 text-center">
              <Globe className="mx-auto mb-3 text-gray-400" size={32} />
              <h3 className="font-medium">No website integrations</h3>
              <p className="mt-1 text-sm text-gray-500">
                Add an integration to start importing products.
              </p>
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-2">
            {integrations.map(item => (
              <div key={item._id} className="space-y-4 rounded-xl border bg-white p-5">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-[#EEEEF8] p-3 text-[#4F46A5]">
                    <Globe size={22} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold">
                      {item.name}
                    </h3>
                    <p className="truncate text-xs text-gray-500">
                      {item.websiteUrl}
                    </p>
                    <p className="mt-1 text-xs capitalize text-gray-400">
                      {item.provider} API
                    </p>
                  </div>

                  <Status value={item.connectionStatus} />
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Status</p>
                    <Status value={item.status} />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Sync status</p>
                    <Status value={item.syncStatus} />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Last sync</p>
                    <p className="mt-1 text-xs font-medium">
                      {formatDate(item.lastSyncedAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Frequency</p>
                    <p className="mt-1 text-xs font-medium">
                      {item.syncEnabled
                        ? "Every " + item.syncIntervalMinutes + " min"
                        : "Manual"}
                    </p>
                  </div>
                </div>

                {item.lastError && (
                  <p className="text-xs text-red-600">
                    {item.lastError}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button className={buttonClass}
                    disabled={!!busy}
                    onClick={() => openForm(item)}>
                    <Pencil size={14} /> Edit
                  </button>

                  <button className={buttonClass}
                    disabled={!!busy}
                    onClick={() => perform(item, "test")}>
                    <Plug size={14} /> Test Connection
                  </button>

                  <button className={buttonClass}
                    disabled={!!busy ||
                      (item.status !== "active" &&
                       item.connectionStatus !== "connected")}
                    onClick={() => perform(
                      item,
                      item.status === "active"
                        ? "deactivate" : "activate"
                    )}>
                    {item.status === "active"
                      ? "Deactivate" : "Activate"}
                  </button>

                  <button className={buttonClass}
                    disabled={!!busy || item.status !== "active"}
                    onClick={() => perform(item, "sync")}>
                    <RefreshCw size={14} /> Sync Now
                  </button>

                  <button className={buttonClass}
                    disabled={!!busy || item.status !== "active"}
                    onClick={() => perform(item, "automatic")}>
                    {item.syncEnabled
                      ? "Disable Auto Sync" : "Enable Auto Sync"}
                  </button>

                  <button className={buttonClass}
                    disabled={!!busy}
                    onClick={() => perform(item, "history")}>
                    <History size={14} /> History
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {mode === "catalog" && (
        <>
          <div className="rounded-xl border bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[#EEEEF8] p-3 text-[#4F46A5]">
                <Package size={24} />
              </div>
              <div>
                <p className="text-xs text-gray-500">
                  Matching products
                </p>
                <p className="text-2xl font-semibold">
                  {total.toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border bg-white">
            <form
              className="flex flex-wrap items-center gap-3 border-b p-4"
              onSubmit={e => {
                e.preventDefault();
                setPage(1);
                setQuery(search);
              }}
            >
              <div className="min-w-[180px] flex-1">
                <input
                  className={inputClass}
                  placeholder="Search title, SKU or brand..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              <select
                className={inputClass + " !w-auto"}
                value={status}
                onChange={e => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </select>

              <button className={buttonClass} type="submit">
                <Search size={14} /> Search
              </button>
            </form>

            <div className="border-b bg-gray-50 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={buttonClass}
                  onClick={() => setAdvancedOpen(v => !v)}>
                  {advancedOpen ? "Hide Filters" : "Advanced Filters"}
                </button>

                <button type="button" className={buttonClass}
                  onClick={() => {
                    setCatalogFilters(emptyCatalogFilters);
                    setAppliedFilters(emptyCatalogFilters);
                    setSearch("");
                    setQuery("");
                    setStatus("");
                    setPage(1);
                  }}>
                  Clear Filters
                </button>

                <button type="button" className={buttonClass}
                  disabled={loading}
                  onClick={() => setCatalogRefresh(n => n + 1)}>
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>

              {advancedOpen && (
                <form
                  className="mt-4"
                  onSubmit={e => {
                    e.preventDefault();
                    setPage(1);
                    setAppliedFilters({...catalogFilters});
                  }}>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {([
                      ["brand", "Brand"],
                      ["category", "Category"],
                      ["color", "Color"],
                      ["fabric", "Fabric"],
                      ["occasion", "Occasion"],
                      ["season", "Season"],
                      ["minPrice", "Minimum Price"],
                      ["maxPrice", "Maximum Price"],
                      ["minDiscount", "Minimum Discount %"],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="space-y-1">
                        <span className="text-xs font-medium text-gray-600">
                          {label}
                        </span>
                        <input
                          className={inputClass}
                          type={key.startsWith("min") ||
                            key.startsWith("max") ? "number" : "text"}
                          min={0}
                          max={key === "minDiscount" ? 100 : undefined}
                          step="any"
                          placeholder={label}
                          value={catalogFilters[key]}
                          onChange={e => setCatalogFilters(v => ({
                            ...v, [key]: e.target.value,
                          }))}
                        />
                      </label>
                    ))}

                    <label className="space-y-1">
                      <span className="text-xs font-medium text-gray-600">
                        Stock Availability
                      </span>
                      <select className={inputClass}
                        value={catalogFilters.stock}
                        onChange={e => setCatalogFilters(v => ({
                          ...v, stock: e.target.value,
                        }))}>
                        <option value="">All stock statuses</option>
                        <option value="in_stock">In stock</option>
                        <option value="out_of_stock">Out of stock</option>
                        <option value="unknown">Unknown</option>
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-xs font-medium text-gray-600">
                        Marketing Eligibility
                      </span>
                      <select className={inputClass}
                        value={catalogFilters.eligible}
                        onChange={e => setCatalogFilters(v => ({
                          ...v, eligible: e.target.value,
                        }))}>
                        <option value="">All products</option>
                        <option value="yes">Eligible at last sync</option>
                        <option value="no">Not eligible</option>
                      </select>
                    </label>
                  </div>

                  <button type="submit"
                    className={primaryClass + " mt-4"}>
                    Apply Filters
                  </button>
                </form>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr>
                    {[
                      "Product", "SKU", "Brand / Category",
                      "Selling Price", "Discount",
                      "Inventory", "Attributes", "Status",
                      "Marketing",
                    ].map(title => (
                      <th key={title} className="px-4 py-3 font-medium">
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {products.map(item => (
                    <tr key={item._id} className="hover:bg-gray-50">
                      <td className="max-w-[280px] px-4 py-3">
                        <div className="flex items-center gap-3">
                          {item.primaryImage &&
                           item.primaryImage.startsWith("https://") ? (
                            <PreviewImage unoptimized width={48} height={48}
                              src={item.primaryImage}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="size-12 shrink-0 rounded-md border object-cover"
                            />
                          ) : (
                            <div className="flex size-12 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-400">
                              <Package size={20} />
                            </div>
                          )}

                          <span className="line-clamp-2 font-medium">
                            {item.title}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {item.sku || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <p>{item.brand || "—"}</p>
                        <p className="text-xs text-gray-500">
                          {item.category || "—"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-semibold">
                          {money(item.sellingPrice, item.currency)}
                        </p>
                        {item.mrp !== null &&
                         item.mrp > item.sellingPrice && (
                          <p className="text-xs text-gray-400 line-through">
                            {money(item.mrp, item.currency)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-emerald-700">
                        {item.discountPercentage || 0}%
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {item.availableInventory ?? "Unknown"}
                        </p>
                        <p className="text-xs text-gray-500">
                          Total: {item.inventory ?? "Unknown"}
                        </p>
                        <p className="text-xs text-gray-500">
                          Reserved: {item.reservedInventory ?? "Unknown"}
                        </p>
                      </td>

                      <td className="px-4 py-3 text-xs">
                        <p>{item.color || "—"}</p>
                        <p>{item.fabric || "—"}</p>
                        <p className="text-gray-500">
                          {item.occasion || ""}
                        </p>
                        <p className="text-gray-500">
                          {item.season || ""}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <Status value={item.status} />
                      </td>

                      <td className="px-4 py-3">
                        <span className={
                          "whitespace-nowrap rounded-full px-2 py-1 text-xs " +
                          (item.marketingEligible
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-600")
                        }>
                          {item.marketingEligible
                            ? "Eligible at sync" : "Not eligible"}
                        </span>

                        {item.productUrl?.startsWith("https://") && (
                          <a href={item.productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 block text-xs text-indigo-600 hover:underline">
                            View Product
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!products.length && (
                <div className="p-12 text-center text-sm text-gray-500">
                  {loading
                    ? "Loading products..."
                    : "No products found. Synchronize an integration first."}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t p-4 text-xs text-gray-500">
              <span>
                {total ? "Page " + page + " of " + totalPages : "0 products"}
              </span>

              <div className="flex gap-2">
                <button className={buttonClass}
                  disabled={page <= 1 || loading}
                  onClick={() => setPage(n => n - 1)}>
                  <ChevronLeft size={14} /> Previous
                </button>

                <button className={buttonClass}
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage(n => n + 1)}>
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal="true"
            aria-label="Website integration settings"
            className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">

            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h2 className="text-lg font-semibold">
                  {editing ? "Edit Integration" : "Add Website Integration"}
                </h2>
                <p className="text-xs text-gray-500">
                  Configure external product API access.
                </p>
              </div>
              <button
                aria-label="Close"
                disabled={!!busy}
                onClick={() => setFormOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form
              className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5"
              id="product-integration-form"
              onSubmit={e => {
                e.preventDefault();
                void saveIntegration();
              }}
            >
              {error && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Integration name">
                  <input required className={inputClass}
                    value={form.name}
                    onChange={e => updateForm("name", e.target.value)}
                    placeholder="MYSMME Product Catalog" />
                </Field>

                <Field label="Provider">
                  <select className={inputClass}
                    value={form.provider}
                    onChange={e => updateForm("provider", e.target.value)}>
                    <option value="custom">Custom API</option>
                    <option value="shopify">Shopify (manual mapping)</option>
                    <option value="woocommerce">WooCommerce (manual mapping)</option>
                  </select>
                </Field>

                <Field label="Website URL">
                  <input required type="url" className={inputClass}
                    value={form.websiteUrl}
                    onChange={e => updateForm("websiteUrl", e.target.value)}
                    placeholder="https://example.com" />
                </Field>

                <Field label="API base URL">
                  <input required type="url" className={inputClass}
                    value={form.apiBaseUrl}
                    onChange={e => updateForm("apiBaseUrl", e.target.value)}
                    placeholder="https://example.com/api" />
                </Field>

                <Field label="Product endpoint">
                  <input required className={inputClass}
                    value={form.productEndpoint}
                    onChange={e => updateForm("productEndpoint", e.target.value)} />
                </Field>

                <Field label="Currency">
                  <input required maxLength={3} className={inputClass}
                    value={form.currency}
                    onChange={e => updateForm("currency", e.target.value.toUpperCase())} />
                </Field>
              </div>

              <section className="space-y-3 rounded-xl border p-4">
                <h3 className="text-sm font-semibold">API Authentication</h3>

                <Field label="Authentication method">
                  <select className={inputClass}
                    value={form.authType}
                    onChange={e => updateForm("authType", e.target.value)}>
                    <option value="none">No authentication</option>
                    <option value="bearer">Bearer token</option>
                    <option value="api_key">API key</option>
                    <option value="basic">Basic authentication</option>
                  </select>
                </Field>

                {form.authType === "bearer" && (
                  <Field label="Bearer token">
                    <input type="password" autoComplete="new-password"
                      className={inputClass}
                      value={form.token}
                      placeholder={editing?.hasCredentials
                        ? "Leave blank to retain existing token"
                        : "Enter API token"}
                      onChange={e => updateForm("token", e.target.value)} />
                  </Field>
                )}

                {form.authType === "api_key" && (
                  <>
                    <Field label="API key header">
                      <input className={inputClass}
                        value={form.apiKeyHeader}
                        onChange={e => updateForm("apiKeyHeader", e.target.value)} />
                    </Field>

                    <Field label="API key">
                      <input type="password" autoComplete="new-password"
                        className={inputClass}
                        value={form.apiKey}
                        onChange={e => updateForm("apiKey", e.target.value)} />
                    </Field>
                  </>
                )}

                {form.authType === "basic" && (
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="API username">
                      <input className={inputClass}
                        value={form.username}
                        onChange={e => updateForm("username", e.target.value)} />
                    </Field>

                    <Field label="API password">
                      <input type="password" autoComplete="new-password"
                        className={inputClass}
                        value={form.password}
                        onChange={e => updateForm("password", e.target.value)} />
                    </Field>
                  </div>
                )}

                <p className="text-xs text-gray-500">
                  Credentials are encrypted on the server.
                  Existing credentials are never displayed.
                </p>
              </section>

              <section className="space-y-3 rounded-xl border p-4">
                <h3 className="text-sm font-semibold">
                  Synchronization Configuration
                </h3>

                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Sync frequency">
                    <select className={inputClass}
                      value={form.syncIntervalMinutes}
                      onChange={e => updateForm(
                        "syncIntervalMinutes",
                        Number(e.target.value)
                      )}>
                      {[15, 30, 60, 360, 720, 1440].map(n => (
                        <option key={n} value={n}>
                          Every {n} minutes
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Pagination">
                    <select className={inputClass}
                      value={form.pagination}
                      onChange={e => updateForm("pagination", e.target.value)}>
                      <option value="none">Single response</option>
                      <option value="page">Page number and limit</option>
                    </select>
                  </Field>

                  <Field label="Product records path">
                    <input className={inputClass}
                      value={form.recordsPath}
                      placeholder="Auto detect or data.products"
                      onChange={e => updateForm("recordsPath", e.target.value)} />
                  </Field>

                  {form.pagination === "page" && (
                    <>
                      <Field label="Page parameter">
                        <input required className={inputClass}
                          value={form.pageParam}
                          onChange={e => updateForm("pageParam", e.target.value)} />
                      </Field>
                      <Field label="Limit parameter">
                        <input required className={inputClass}
                          value={form.limitParam}
                          onChange={e => updateForm("limitParam", e.target.value)} />
                      </Field>
                    </>
                  )}
                </div>
              </section>

              <section className="rounded-xl border p-4">
                <button type="button"
                  className="flex w-full items-center justify-between text-sm font-semibold"
                  onClick={() => setMappingOpen(!mappingOpen)}>
                  Product Field Mapping
                  <span className="text-xs font-normal text-[#4F46A5]">
                    {mappingOpen ? "Hide fields" : "Configure fields"}
                  </span>
                </button>

                {mappingOpen && (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs text-gray-500">
                      Enter the corresponding JSON field path.
                      Blank fields use the default mapping shown.
                    </p>

                    {fields.map(([key, label, fallback]) => (
                      <div key={key}
                        className="grid items-center gap-2 md:grid-cols-2">
                        <span className="text-xs font-medium text-gray-600">
                          {label}
                        </span>

                        <input className={inputClass}
                          aria-label={label + " mapping"}
                          placeholder={fallback}
                          value={form.mapping[key] || ""}
                          onChange={e => {
                            const value = e.target.value;

                            setForm(current => {
                              const mapping = {...current.mapping};

                              if (value) mapping[key] = value;
                              else delete mapping[key];

                              return {...current, mapping};
                            });
                          }} />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </form>

            <div className="flex justify-end gap-2 border-t p-4">
              <button className={buttonClass}
                disabled={!!busy}
                onClick={() => setFormOpen(false)}>
                Cancel
              </button>

              <button className={primaryClass}
                type="submit"
                form="product-integration-form"
                disabled={!!busy}>
                {busy === "save" ? "Saving..." : "Save Integration"}
              </button>
            </div>
          </div>
        </div>
      )}

      {historyName && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal="true"
            aria-label="Synchronization history"
            className="max-h-[90dvh] w-full max-w-5xl overflow-auto rounded-xl bg-white shadow-xl">

            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-5">
              <div>
                <h2 className="font-semibold">Synchronization History</h2>
                <p className="text-xs text-gray-500">{historyName}</p>
              </div>
              <button aria-label="Close history"
                onClick={() => setHistoryName("")}>
                <X size={20} />
              </button>
            </div>

            <div className="overflow-x-auto p-4">
              <table className="w-full min-w-[750px] text-left text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    {[
                      "Started", "Type", "Status", "Fetched",
                      "Created", "Updated", "Skipped", "Failed",
                    ].map(label => (
                      <th key={label} className="p-3 font-medium">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {logs.map(log => (
                    <tr key={log._id}>
                      <td className="p-3">{formatDate(log.startedAt)}</td>
                      <td className="p-3 capitalize">{log.triggeredBy}</td>
                      <td className="p-3">
                        <Status value={log.status} />
                        {log.errorMessage && (
                          <p className="mt-1 max-w-[180px] text-red-600">
                            {log.errorMessage}
                          </p>
                        )}
                      </td>
                      <td className="p-3">{log.totalFetched}</td>
                      <td className="p-3">{log.createdCount}</td>
                      <td className="p-3">{log.updatedCount}</td>
                      <td className="p-3">{log.skippedCount}</td>
                      <td className="p-3">{log.failedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!logs.length && (
                <p className="p-8 text-center text-sm text-gray-500">
                  No synchronization history yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
