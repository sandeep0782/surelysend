"use client";

import PreviewImage from "next/image";
import { useEffect, useState } from "react";
import { Package, Plus, X, RefreshCw } from "lucide-react";
import type { EmailDesignBlock } from "@/lib/email-campaign-api";
import { defaultAdvancedCard } from "./email-advanced-card";

type Collection = {
  _id: string;
  name: string;
  collectionType: string;
  status: string;
};

type Product = {
  _id: string;
  title: string;
  sku?: string;
  description?: string;
  primaryImage?: string;
  productUrl?: string;
  sellingPrice: number;
  mrp?: number | null;
  currency: string;
  discountPercentage?: number;
  marketingEligible?: boolean;
  status: string;
};

type Page<T> = {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
};

const input =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm";

const button =
  "inline-flex items-center justify-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm disabled:opacity-50";

async function request<T>(path: string): Promise<T> {
  const response = await fetch("/api/proxy" + path, {
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.success) {
    throw new Error(data?.message || "Unable to load collections.");
  }

  return data.data as T;
}

function safeUrl(value?: string): string {
  try {
    const url = new URL(value || "");

    return url.protocol === "https:" &&
      !url.username && !url.password
      ? url.href : "";
  } catch {
    return "";
  }
}

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return String(value);
  }
}

function clean(value: string, limit: number) {
  return value.replace(/[{}]/g, "").trim().slice(0, limit);
}

function selectable(product: Product) {
  return !!product._id &&
    !!safeUrl(product.primaryImage) &&
    Number.isFinite(product.sellingPrice) &&
    product.sellingPrice >= 0;
}

function eligible(product: Product) {
  return product.marketingEligible === true &&
    product.status === "active" &&
    Number.isFinite(product.sellingPrice) &&
    product.sellingPrice > 0 &&
    !!safeUrl(product.primaryImage) &&
    !!safeUrl(product.productUrl);
}

export function EmailProductCollectionPicker({
  organizationId,
  blocks,
  onChange,
}: {
  organizationId: string;
  blocks: EmailDesignBlock[];
  onChange: (blocks: EmailDesignBlock[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionId, setCollectionId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product[]>([]);
  const [columns, setColumns] = useState<1 | 2 | 3>(2);
  const [layout, setLayout] = useState("product");
  const [showMrp, setShowMrp] = useState(true);
  const [showDiscount, setShowDiscount] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const remaining = Math.max(0, 50 - blocks.length);

  const base = "/product-collections/admin/" +
    encodeURIComponent(organizationId);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [organizationId];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setCollectionId("");
    setCollections([]);
    setProducts([]);
    setSelected([]);
    setPage(1);
    setOpen(false);
  }

  useEffect(() => {
    if (!open || !organizationId) return;

    let cancelled = false;

    async function load() {
      setBusy(true);
      setError("");

      try {
        const first = await request<Page<Collection>>(
          base + "?page=1&limit=100"
        );

        const all = [...first.items];

        for (let n = 2; n <= Math.min(first.totalPages, 10); n++) {
          if (cancelled) return;

          const next = await request<Page<Collection>>(
            base + "?page=" + n + "&limit=100"
          );

          all.push(...next.items);
        }

        if (!cancelled) {
          setCollections(all.filter(c => c.status === "active"));
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Request failed.");
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    }

    void load();

    return () => { cancelled = true; };
  }, [open, organizationId, base, refresh]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [open, organizationId, collectionId, base, page, refresh];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    if (Boolean(open && collectionId && organizationId)) {
    setBusy(true);
    setError("");
    setProducts([]);
    }
  }
  useEffect(() => {
    if (!open || !collectionId || !organizationId) return;

    let cancelled = false;

    request<Page<Product>>(
      base + "/" + encodeURIComponent(collectionId) +
      "/products?page=" + page + "&limit=24"
    ).then(data => {
      if (!cancelled) {
        setProducts(data.items);
        setPages(data.totalPages);
        setTotal(data.total);
      }
    }).catch(e => {
      if (!cancelled) setError(e.message);
    }).finally(() => {
      if (!cancelled) setBusy(false);
    });

    return () => { cancelled = true; };
  }, [open, organizationId, collectionId, base, page, refresh]);

  function toggle(product: Product) {
    setSelected(current => {
      if (current.some(p => p._id === product._id)) {
        return current.filter(p => p._id !== product._id);
      }

      if (!selectable(product) || current.length >= remaining) {
        return current;
      }

      return [...current, product];
    });
  }

  function selectPage() {
    setSelected(current => {
      const next = new Map(current.map(p => [p._id, p]));

      for (const product of products) {
        if (selectable(product) && next.size < remaining) {
          next.set(product._id, product);
        }
      }

      return [...next.values()];
    });
  }

  function insert() {
    if (busy || !selected.length || selected.length > remaining) {
      return;
    }

    if (selected.some(p => !selectable(p))) {
      setError("One or more products have incomplete catalog data.");
      return;
    }

    const additions: EmailDesignBlock[] = selected.map(product => {
      const title = clean(product.title, 900);

      const discount =
        showDiscount &&
        typeof product.mrp === "number" &&
        product.mrp > product.sellingPrice
          ? Math.round(
              (1 - product.sellingPrice / product.mrp) * 100
            )
          : 0;

      const discountText = discount > 0
        ? " · " + discount + "% OFF" : "";

      const price = showPrice
        ? money(product.sellingPrice, product.currency)
        : "";

      const mrp =
        showPrice && showMrp &&
        typeof product.mrp === "number" &&
        product.mrp > product.sellingPrice
          ? money(product.mrp, product.currency)
          : "";

      const block: EmailDesignBlock = {
        catalogDisplay: {
          showPrice,
          showMrp,
          showDiscount,
        },
        catalogProductId: product._id,
        catalogCollectionId: collectionId,
        catalogSnapshot: {
          sellingPrice: product.sellingPrice,
          mrp: product.mrp ?? null,
          currency: product.currency || "INR",
        },
        id: crypto.randomUUID(),
        type: layout === "product" ? "product" : "advanced_card",
        content: title + discountText,
        image: safeUrl(product.primaryImage),
        link: safeUrl(product.productUrl),
        price,
        mrp,
        columns: layout === "product" ? columns : 1,
        color: "#008b69",
      };

      if (layout !== "product") {
        block.advancedCard = {
          ...defaultAdvancedCard,
          imagePosition: layout === "right" ? "right" :
            layout === "top" ? "top" : "left",
          description: clean(product.description || "", 1000),
          showPrice,
          showButton: true,
          buttonText: "Shop Now",
        };
      }

      return block;
    });

    onChange([...blocks, ...additions]);
    setSelected([]);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className={button + " border-emerald-500 bg-emerald-50 text-emerald-700"}
        disabled={!organizationId || remaining === 0}
        onClick={() => setOpen(true)}
      >
        <Package size={15} />
        Import Products from Collection
      </button>

      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Import collection products"
            className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b p-4">
              <div>
                <h2 className="font-semibold">Import Collection Products</h2>
                <p className="text-xs text-gray-500">
                  Add catalog products to your email design.
                </p>
              </div>

              <button type="button" aria-label="Close"
                onClick={() => setOpen(false)}>
                <X size={22} />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              {error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              <div className="grid gap-3 md:grid-cols-3">
                <label className="space-y-1 text-sm">
                  Product Collection
                  <select className={input}
                    value={collectionId}
                    disabled={busy}
                    onChange={e => {
                      setCollectionId(e.target.value);
                      setSelected([]);
                      setProducts([]);
                      setPage(1);
                      setPages(0);
                      setTotal(0);
                    }}>
                    <option value="">Select collection</option>
                    {collections.map(c => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.collectionType})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-sm">
                  Product Layout
                  <select className={input} value={layout}
                    onChange={e => setLayout(e.target.value)}>
                    <option value="product">Classic Product Grid</option>
                    <option value="left">Advanced Card - Image Left</option>
                    <option value="right">Advanced Card - Image Right</option>
                    <option value="top">Advanced Card - Image Top</option>
                  </select>
                </label>

                {layout === "product" && (
                  <label className="space-y-1 text-sm">
                    Products per Row
                    <select className={input} value={columns}
                      onChange={e => setColumns(
                        Number(e.target.value) as 1 | 2 | 3
                      )}>
                      <option value={1}>1 Product</option>
                      <option value={2}>2 Products</option>
                      <option value={3}>3 Products</option>
                    </select>
                  </label>
                )}
              </div>

              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showPrice}
                    onChange={e => setShowPrice(e.target.checked)} />
                  Show selling price
                </label>

                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showMrp}
                    disabled={!showPrice}
                    onChange={e => setShowMrp(e.target.checked)} />
                  Show MRP
                </label>

                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showDiscount}
                    onChange={e => setShowDiscount(e.target.checked)} />
                  Show discount
                </label>
              </div>

              <div className="rounded-lg border bg-gray-50 p-3 text-xs text-gray-600">
                Draft products may be used for internal designing.
                Live campaigns require published, available products.
                Catalog prices are checked before live execution.
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {total} products · {selected.length} selected
                </p>

                <div className="flex flex-wrap gap-2">
                  <button type="button" className={button}
                    disabled={busy}
                    onClick={() => {
                      setSelected([]);
                      setRefresh(n => n + 1);
                    }}>
                    <RefreshCw size={14} /> Refresh
                  </button>

                  <button type="button" className={button}
                    disabled={busy || !products.some(selectable)}
                    onClick={selectPage}>
                    Select Products on Page
                  </button>

                  <button type="button" className={button}
                    onClick={() => setSelected([])}>
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
                {products.map(product => {
                  const checked = selected.some(
                    p => p._id === product._id
                  );

                  return (
                    <label key={product._id}
                      className={
                        "overflow-hidden rounded-lg border " +
                        (checked ? "ring-2 ring-emerald-500" : "")
                      }>
                      <div className="relative aspect-[3/4] bg-gray-50">
                        {safeUrl(product.primaryImage) && (
                          <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "100%" }}
                            src={safeUrl(product.primaryImage)}
                            alt={product.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="size-full object-contain"
                          />
                        )}

                        <input type="checkbox"
                          aria-label={"Select " + product.title}
                          checked={checked}
                          disabled={!selectable(product) || busy}
                          onChange={() => toggle(product)}
                          className="absolute right-2 top-2 size-5 accent-emerald-600"
                        />
                      </div>

                      <div className="space-y-1 p-3">
                        <p className="line-clamp-2 text-xs font-medium">
                          {product.title}
                        </p>

                        <p className="text-sm font-semibold">
                          {money(product.sellingPrice, product.currency)}
                        </p>

                        <p className="text-xs text-gray-500">
                          {eligible(product)
                            ? "Eligible at last sync"
                            : "Internal preview only"}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {busy && (
                <p className="text-center text-sm text-gray-500">
                  Loading products...
                </p>
              )}

              {!busy && collectionId && !products.length && (
                <p className="py-6 text-center text-sm text-gray-500">
                  No products in this collection.
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button type="button" className={button}
                  disabled={busy || page <= 1}
                  onClick={() => setPage(n => n - 1)}>
                  Previous
                </button>

                <span className="self-center text-xs text-gray-500">
                  {pages ? page + " / " + pages : "0"}
                </span>

                <button type="button" className={button}
                  disabled={busy || page >= pages}
                  onClick={() => setPage(n => n + 1)}>
                  Next
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t p-4">
              <p className="text-xs text-gray-500">
                {remaining} template blocks available
              </p>

              <button type="button"
                disabled={busy || !selected.length ||
                  selected.length > remaining}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                onClick={insert}>
                <Plus size={16} />
                Insert {selected.length} Products
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
