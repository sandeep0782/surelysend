"use client";
import PreviewImage from "next/image";
import { useWorkspaceUser } from "@/components/organization/workspace-context";

import { useEffect, useState } from "react";
import {
  Package, Plus, Search, Eye, Pencil,
  Archive, X, RefreshCw,
} from "lucide-react";

const input = "w-full rounded-lg border bg-white px-3 py-2 text-sm";
const button = "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50";

const groups = [
  ["brands", "brand", "Brands"],
  ["categories", "category", "Categories"],
  ["colors", "color", "Colors"],
  ["fabrics", "fabric", "Fabrics"],
  ["occasions", "occasion", "Occasions"],
  ["seasons", "season", "Seasons"],
  ["tags", "tags", "Tags"],
] as const;

const numericRules = [
  ["minPrice", "Minimum Price"],
  ["maxPrice", "Maximum Price"],
  ["minDiscount", "Minimum Discount %"],
  ["minInventory", "Minimum Available Inventory"],
  ["minSalesQuantity", "Minimum Sales Quantity"],
  ["newArrivalDays", "New Arrivals Within Days"],
] as const;

type Organization = { _id: string; name: string; status?: string };
type Product = { _id: string; title: string; primaryImage?: string; sku?: string; brand?: string; currency: string; sellingPrice: number; marketingEligible?: boolean };
type Rules = {
  integrationIds: string[]; brands: string[]; categories: string[]; colors: string[];
  fabrics: string[]; occasions: string[]; seasons: string[]; tags: string[];
  minPrice: number | null; maxPrice: number | null; minDiscount: number | null;
  minInventory: number | null; minSalesQuantity: number | null; newArrivalDays: number | null;
  currency: string; featuredOnly: boolean; eligibleOnly: boolean; stockStatus: string;
};
type CollectionForm = {
  name: string; description: string; collectionType: string; productIds: string[];
  rules: Rules; sortBy: string; productLimit: number; coverImage: string; status: string;
};
type Collection = Omit<Partial<CollectionForm>, "rules" | "name"> & {
  _id: string; name: string; rules?: Partial<Rules>;
};
type Options = Partial<Record<"brand" | "category" | "color" | "fabric" | "occasion" | "season" | "tags", string[]>> & {
  integrations?: { _id: string; name: string }[];
};
type Page<T> = { items: T[]; page: number; totalPages: number; total: number; matchedCount?: number };

function blankForm(): CollectionForm {
  return {
    name: "",
    description: "",
    collectionType: "manual",
    productIds: [],
    rules: {
      integrationIds: [],
      brands: [],
      categories: [],
      colors: [],
      fabrics: [],
      occasions: [],
      seasons: [],
      tags: [],
      minPrice: null,
      maxPrice: null,
      currency: "INR",
      minDiscount: null,
      minInventory: null,
      minSalesQuantity: null,
      newArrivalDays: null,
      featuredOnly: false,
      eligibleOnly: true,
      stockStatus: "any",
    },
    sortBy: "manual",
    productLimit: 100,
    coverImage: "",
    status: "active",
  };
}

async function api<T = unknown>(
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
        ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json();

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Request failed.");
  }

  return data.data ?? data;
}

function ProductCard({ product, selected, toggle }: { product: Product; selected?: boolean; toggle?: () => void }) {
  return (
    <div className={
      "overflow-hidden rounded-xl border bg-white " +
      (selected ? "ring-2 ring-indigo-500" : "")
    }>
      <div className="relative aspect-[4/3] bg-gray-50">
        {product.primaryImage?.startsWith("https://") ? (
          <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "100%" }}
            src={product.primaryImage}
            alt={product.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-full object-contain"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-gray-300">
            <Package size={36} />
          </div>
        )}

        {toggle && (
          <input
            type="checkbox"
            aria-label={"Select " + product.title}
            checked={!!selected}
            onChange={toggle}
            className="absolute right-3 top-3 size-5 accent-indigo-600"
          />
        )}
      </div>

      <div className="space-y-1 p-3">
        <p className="line-clamp-2 text-sm font-medium">
          {product.title}
        </p>
        <p className="text-xs text-gray-500">
          {product.sku || product.brand || ""}
        </p>
        <p className="text-sm font-semibold">
          {product.currency} {product.sellingPrice}
        </p>
        <p className="text-xs text-gray-500">
          {product.marketingEligible
            ? "Eligible at last sync"
            : "Not marketing eligible"}
        </p>
      </div>
    </div>
  );
}

function Pager({ page, pages, change, disabled }: { page: number; pages: number; change: (page: number) => void; disabled: boolean }) {
  return (
    <div className="flex items-center justify-end gap-2">
      <button className={button}
        disabled={disabled || page <= 1}
        onClick={() => change(page - 1)}>
        Previous
      </button>
      <span className="text-xs text-gray-500">
        {pages ? page + " / " + pages : "0"}
      </span>
      <button className={button}
        disabled={disabled || page >= pages}
        onClick={() => change(page + 1)}>
        Next
      </button>
    </div>
  );
}

export default function ProductCollectionsPage() {
  const tenant = useWorkspaceUser();
  const canWrite = !tenant || tenant.role !== "viewer";
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [org, setOrg] = useState("");
  const [collections, setCollections] = useState<Collection[]>([]);
  const [options, setOptions] = useState<Options>({});
  const [form, setForm] = useState<CollectionForm>(blankForm);
  const [editing, setEditing] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [listPage, setListPage] = useState(1);
  const [listPages, setListPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [archived, setArchived] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [productPage, setProductPage] = useState(1);
  const [productPages, setProductPages] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  const [preview, setPreview] = useState<Page<Product> | null>(null);
  const [previewId, setPreviewId] = useState("");
  const [previewName, setPreviewName] = useState("");

  const base = "/product-collections/admin/" + org;

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [tenant];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    if (tenant) { setOrganizations([tenant.organization]); setOrg(tenant.organization._id); }
    else { setOrganizations([]); setOrg(""); }
    setCollections([]); setOptions({}); setProducts([]); setPreview(null); setOpen(false); setEditing("");
  }
  useEffect(() => {
    if (tenant) return;
    let cancelled = false;
    api<Organization[] | { organizations?: Organization[]; items?: Organization[]; data?: Organization[] }>("/organizations").then(data => {
      if (cancelled) return;
      const rows = Array.isArray(data)
        ? data : data.organizations || data.items || data.data || [];

      const active = rows.filter(
        (item: Organization) => !item.status || item.status === "active"
      );

      setOrganizations(active);
      setOrg(active[0]?._id || "");
    }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [tenant]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [org, base, listPage, archived, refresh];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    if (Boolean(org)) {
    setCollections([]);
    }
  }
  useEffect(() => {
    if (!org) return;
    let cancelled = false;

    api<Page<Collection>>(base + "?page=" + listPage +
      "&limit=25&includeArchived=" + archived)
      .then(data => {
        if (!cancelled) {
          setCollections(data.items || []);
          setListPages(data.totalPages || 0);
          setTotal(data.total || 0);
        }
      }).catch(e => {
        if (!cancelled) setError(e.message);
      });

    return () => { cancelled = true; };
  }, [org, base, listPage, archived, refresh]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [org, base, refresh];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    if (Boolean(org)) {
    setOptions({});
    }
  }
  useEffect(() => {
    if (!org) return;
    let cancelled = false;

    api<Options>(base + "/options").then(data => {
      if (!cancelled) setOptions(data);
    }).catch(e => {
      if (!cancelled) setError(e.message);
    });

    return () => { cancelled = true; };
  }, [org, base, refresh]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs4 = [
    open, org, base, productPage, query,
    form.collectionType, form.rules.eligibleOnly,
  ];
  const [previousResetInputs4, setPreviousResetInputs4] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs4 === null || resetInputs4.some((value, index) => !Object.is(value, previousResetInputs4[index]))) {
    setPreviousResetInputs4(resetInputs4);
    if (Boolean(open && org && form.collectionType === "manual")) {
    setProducts([]);
    }
  }
  useEffect(() => {
    if (!open || !org || form.collectionType !== "manual") return;
    let cancelled = false;

    const params = new URLSearchParams({
      page: String(productPage),
      limit: "24",
      search: query,
      eligibleOnly: String(form.rules.eligibleOnly),
    });

    api<Page<Product>>(base + "/products?" + params).then(data => {
      if (!cancelled) {
        setProducts(data.items || []);
        setProductPages(data.totalPages || 0);
      }
    }).catch(e => {
      if (!cancelled) setError(e.message);
    });

    return () => { cancelled = true; };
  }, [
    open, org, base, productPage, query,
    form.collectionType, form.rules.eligibleOnly,
  ]);

  function update<K extends keyof CollectionForm>(key: K, value: CollectionForm[K]) {
    setForm(v => ({ ...v, [key]: value }));
  }

  function rule<K extends keyof Rules>(key: K, value: Rules[K]) {
    setForm(v => ({
      ...v,
      rules: { ...v.rules, [key]: value },
    }));
  }

  function edit(item?: Collection) {
    if (!canWrite) return;
    const defaults = blankForm();

    if (item) {
      const saved: Partial<Omit<CollectionForm, "rules">> = item;
      function copyField<K extends Exclude<keyof CollectionForm, "rules">>(key: K) {
        const value = saved[key];
        if (value !== undefined) defaults[key] = value;
      }
      for (const key of Object.keys(defaults) as (keyof CollectionForm)[]) {
        if (key !== "rules") copyField(key);
      }
      function copyRule<K extends keyof Rules>(key: K) {
        const value = item?.rules?.[key];
        if (value !== undefined) defaults.rules[key] = value;
      }
      for (const key of Object.keys(defaults.rules) as (keyof Rules)[]) {
        copyRule(key);
      }
    }

    setForm(defaults);
    setEditing(item?._id || "");
    setSearch("");
    setQuery("");
    setProductPage(1);
    setPreview(null);
    setError("");
    setNotice("");
    setOpen(true);
  }

  function toggle(id: string) {
    setForm(v => ({
      ...v,
      productIds: v.productIds.includes(id)
        ? v.productIds.filter((x: string) => x !== id)
        : [...v.productIds, id].slice(0, 5000),
    }));
  }

  async function save() {
    if (!form.name.trim()) {
      setError("Enter a collection name.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await api(
        base + (editing ? "/" + editing : ""),
        editing ? "PATCH" : "POST",
        form
      );

      setOpen(false);
      setPreview(null);
      setNotice("Collection saved successfully.");
      setListPage(1);
      setRefresh(v => v + 1);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function showPreview(id = "", page = 1, name = "") {
    setBusy(true);
    setError("");

    try {
      const suffix = "?page=" + page + "&limit=24";

      const result = id
        ? await api<Page<Product>>(base + "/" + id + "/products" + suffix)
        : await api<Page<Product>>(base + "/preview" + suffix, "POST", {
            ...form,
            name: form.name || "Preview",
          });

      setPreview(result);
      setPreviewId(id);
      setPreviewName(name || form.name || "Collection Preview");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function archive(item: Collection) {
    if (!canWrite) return;
    if (!window.confirm("Archive " + item.name + "?")) return;

    setBusy(true);
    setError("");

    try {
      await api(base + "/" + item._id + "/archive", "POST", {});
      setNotice("Collection archived.");
      setListPage(1);
      setRefresh(v => v + 1);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            Product Collections
          </h1>
          <p className="text-sm text-gray-500">
            Reusable product selections for marketing campaigns.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!tenant && <select className={input + " !w-auto"}
            value={org}
            disabled={busy || open || !!preview}
            onChange={e => {
              setOrg(e.target.value);
              setListPage(1);
              setError("");
              setNotice("");
            }}>
            {organizations.map(item => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>}

          <button className={button} disabled={busy}
            onClick={() => setRefresh(v => v + 1)}>
            <RefreshCw size={15} /> Refresh
          </button>

          <button className={primary} disabled={!canWrite || !org || busy}
            onClick={() => edit()}>
            <Plus size={16} /> Create Collection
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {notice && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </p>
      )}

      <div className="flex items-center justify-between rounded-xl border bg-white p-4">
        <div>
          <p className="text-xs text-gray-500">Total Collections</p>
          <p className="text-2xl font-semibold">{total}</p>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={archived}
            onChange={e => {
              setArchived(e.target.checked);
              setListPage(1);
            }} />
          Include archived
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {collections.map(item => (
          <div key={item._id}
            className="space-y-3 rounded-xl border bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-indigo-50 p-3 text-indigo-600">
                <Package size={24} />
              </div>
              <div>
                <h2 className="font-semibold">{item.name}</h2>
                <p className="text-xs capitalize text-gray-500">
                  {item.collectionType} · {item.status}
                </p>
              </div>
            </div>

            <p className="line-clamp-2 text-sm text-gray-600">
              {item.description || "No description"}
            </p>

            <div className="space-y-1 text-xs text-gray-500">
              <p>Product limit: {item.productLimit}</p>
              <p>
                {item.collectionType === "manual"
                  ? (item.productIds || []).length + " selected products"
                  : "Automatically evaluated rules"}
              </p>
              <p>
                {item.rules?.eligibleOnly !== false
                  ? "Eligible products only"
                  : "Includes internal preview products"}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button className={button} disabled={busy}
                onClick={() => showPreview(item._id, 1, item.name)}>
                <Eye size={14} /> Preview
              </button>

              <button className={button} disabled={!canWrite || busy}
                onClick={() => edit(item)}>
                <Pencil size={14} /> Edit
              </button>

              {item.status !== "archived" && (
                <button className={button} disabled={!canWrite || busy}
                  onClick={() => archive(item)}>
                  <Archive size={14} /> Archive
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {!collections.length && (
        <p className="rounded-xl border bg-white p-12 text-center text-sm text-gray-500">
          No collections to display.
        </p>
      )}

      <Pager page={listPage} pages={listPages}
        change={setListPage} disabled={busy} />

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
          <div role="dialog" aria-modal="true"
            aria-label="Collection editor"
            className="flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">

            <div className="flex items-center justify-between border-b p-4">
              <h2 className="text-lg font-semibold">
                {editing ? "Edit Collection" : "Create Collection"}
              </h2>
              <button disabled={busy} aria-label="Close editor"
                onClick={() => setOpen(false)}>
                <X size={22} />
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              {error && (
                <p className="mb-3 text-sm text-red-600">{error}</p>
              )}

              <fieldset disabled={busy} className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    Collection Name
                    <input className={input} value={form.name}
                      maxLength={150}
                      onChange={e => update("name", e.target.value)} />
                  </label>

                  <label className="space-y-1 text-sm">
                    Collection Type
                    <select className={input}
                      value={form.collectionType}
                      onChange={e => {
                        const type = e.target.value;
                        setForm(v => ({
                          ...v,
                          collectionType: type,
                          sortBy: type === "manual" ? "manual" : "newest",
                        }));
                      }}>
                      <option value="manual">Manual Collection</option>
                      <option value="dynamic">Dynamic Collection</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-sm md:col-span-2">
                    Description
                    <textarea className={input}
                      value={form.description}
                      maxLength={2000}
                      onChange={e => update("description", e.target.value)} />
                  </label>

                  <label className="space-y-1 text-sm">
                    Sort Products
                    <select className={input} value={form.sortBy}
                      onChange={e => update("sortBy", e.target.value)}>
                      {form.collectionType === "manual" && (
                        <option value="manual">Selection order</option>
                      )}
                      <option value="newest">Newest first</option>
                      <option value="oldest">Oldest first</option>
                      <option value="price_low">Lowest price</option>
                      <option value="price_high">Highest price</option>
                      <option value="discount_high">Highest discount</option>
                      <option value="bestselling">Bestselling</option>
                      <option value="inventory_high">Highest inventory</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-sm">
                    Product Limit
                    <input type="number" min={1} max={5000}
                      className={input} value={form.productLimit}
                      onChange={e => update(
                        "productLimit", Number(e.target.value)
                      )} />
                  </label>

                  <label className="space-y-1 text-sm">
                    Status
                    <select className={input} value={form.status}
                      onChange={e => update("status", e.target.value)}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>

                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox"
                      checked={form.rules.eligibleOnly}
                      onChange={e => {
                        rule("eligibleOnly", e.target.checked);
                        setProductPage(1);
                      }} />
                    Marketing eligible products only
                  </label>
                </div>

                {form.collectionType === "manual" ? (
                  <div className="space-y-4 border-t pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold">
                        Select Products ({form.productIds.length})
                      </h3>

                      <button className={button}
                        onClick={() => update("productIds", [])}>
                        Clear Selection
                      </button>
                    </div>

                    <form className="flex gap-2"
                      onSubmit={e => {
                        e.preventDefault();
                        setProductPage(1);
                        setQuery(search);
                      }}>
                      <input className={input}
                        placeholder="Search product, SKU or brand"
                        value={search}
                        onChange={e => setSearch(e.target.value)} />
                      <button className={button} type="submit">
                        <Search size={15} /> Search
                      </button>
                    </form>

                    <button className={button}
                      onClick={() => update(
                        "productIds",
                        [...new Set([
                          ...form.productIds,
                          ...products.map(p => p._id),
                        ])].slice(0, 5000)
                      )}>
                      Select All on This Page
                    </button>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      {products.map(product => (
                        <ProductCard key={product._id}
                          product={product}
                          selected={form.productIds.includes(product._id)}
                          toggle={() => toggle(product._id)} />
                      ))}
                    </div>

                    {!products.length && (
                      <p className="py-5 text-center text-sm text-gray-500">
                        No matching products. Disable eligible-only filtering
                        to include draft products for internal preparation.
                      </p>
                    )}

                    <Pager page={productPage} pages={productPages}
                      change={setProductPage} disabled={busy} />
                  </div>
                ) : (
                  <div className="space-y-4 border-t pt-5">
                    <h3 className="font-semibold">
                      Dynamic Selection Rules
                    </h3>

                    <p className="text-xs text-gray-500">
                      All configured rule groups must match.
                      Multiple values in a group match any selected value.
                    </p>

                    <div className="grid gap-4 md:grid-cols-3">
                      {groups.map(([key, source, label]) => (
                        <div key={key} className="space-y-2">
                          <p className="text-sm font-medium">{label}</p>
                          <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border p-2">
                            {Array.from(new Set<string>([
                              ...(options[source] || []),
                              ...(form.rules[key] || []),
                            ])).map(value => (
                              <label key={value}
                                className="flex items-center gap-2 text-xs">
                                <input type="checkbox"
                                  checked={form.rules[key].includes(value)}
                                  onChange={e => rule(
                                    key,
                                    e.target.checked
                                      ? [...form.rules[key], value].slice(0, 100)
                                      : form.rules[key].filter(
                                          (x: string) => x !== value
                                        )
                                  )} />
                                {value}
                              </label>
                            ))}
                            {!options[source]?.length &&
                             !form.rules[key]?.length && (
                              <p className="text-xs text-gray-400">
                                No values available
                              </p>
                            )}
                          </div>
                        </div>
                      ))}

                      <div className="space-y-2">
                        <p className="text-sm font-medium">
                          Website Integrations
                        </p>
                        <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border p-2">
                          {(options.integrations || []).map(item => (
                            <label key={item._id}
                              className="flex items-center gap-2 text-xs">
                              <input type="checkbox"
                                checked={form.rules.integrationIds.includes(item._id)}
                                onChange={e => rule(
                                  "integrationIds",
                                  e.target.checked
                                    ? [...form.rules.integrationIds, item._id]
                                    : form.rules.integrationIds.filter(
                                        (x: string) => x !== item._id
                                      )
                                )} />
                              {item.name}
                            </label>
                          ))}
                        </div>
                      </div>

                      {numericRules.map(([key, label]) => (
                        <label key={key} className="space-y-1 text-sm">
                          {label}
                          <input type="number"
                            min={key === "newArrivalDays" ? 1 : 0}
                            max={key === "minDiscount" ? 100 : undefined}
                            step={key === "newArrivalDays" ? 1 : "any"}
                            className={input}
                            value={form.rules[key] ?? ""}
                            onChange={e => rule(
                              key,
                              e.target.value === ""
                                ? null : Number(e.target.value)
                            )} />
                        </label>
                      ))}

                      <label className="space-y-1 text-sm">
                        Price Currency
                        <input className={input}
                          maxLength={3} value={form.rules.currency}
                          onChange={e => rule(
                            "currency", e.target.value.toUpperCase()
                          )} />
                      </label>

                      <label className="space-y-1 text-sm">
                        Stock Status
                        <select className={input}
                          value={form.rules.stockStatus}
                          onChange={e => rule("stockStatus", e.target.value)}>
                          <option value="any">Any</option>
                          <option value="in_stock">In stock</option>
                          <option value="out_of_stock">Out of stock</option>
                          <option value="unknown">Unknown</option>
                        </select>
                      </label>

                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox"
                          checked={form.rules.featuredOnly}
                          onChange={e => rule("featuredOnly", e.target.checked)} />
                        Featured products only
                      </label>
                    </div>
                  </div>
                )}
              </fieldset>
            </div>

            <div className="flex justify-end gap-2 border-t p-4">
              <button className={button} disabled={busy}
                onClick={() => showPreview()}>
                <Eye size={15} /> Preview Collection
              </button>
              <button className={primary} disabled={busy}
                onClick={save}>
                {busy ? "Please wait..." : "Save Collection"}
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3">
          <div role="dialog" aria-modal="true"
            aria-label="Collection preview"
            className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white">

            <div className="flex items-center justify-between border-b p-4">
              <div>
                <h2 className="font-semibold">{previewName}</h2>
                <p className="text-sm text-gray-500">
                  {preview.total} products in collection
                  {typeof preview.matchedCount === "number" &&
                    " · " + preview.matchedCount + " matched"}
                </p>
              </div>
              <button disabled={busy} aria-label="Close preview"
                onClick={() => setPreview(null)}>
                <X size={22} />
              </button>
            </div>

            <div className="overflow-y-auto p-4">
              {error && (
                <p className="text-sm text-red-600">{error}</p>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {(preview.items || []).map(product => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>

              {!preview.items?.length && (
                <p className="p-10 text-center text-sm text-gray-500">
                  No products match this collection.
                </p>
              )}
            </div>

            <div className="border-t p-4">
              <Pager page={preview.page}
                pages={preview.totalPages}
                disabled={busy}
                change={(page: number) => showPreview(
                  previewId, page, previewName
                )} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
