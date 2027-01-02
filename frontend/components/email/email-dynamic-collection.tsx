"use client";

import PreviewImage from "next/image";
import { useEffect, useState } from "react";
import { Package, RefreshCw } from "lucide-react";
import type { EmailDesignBlock } from "@/lib/email-campaign-api";

type Config = NonNullable<EmailDesignBlock["dynamicCollection"]>;

type Collection = {
  _id: string;
  name: string;
  status: string;
  collectionType: string;
};

type Product = {
  _id: string;
  title: string;
  primaryImage?: string;
  productUrl?: string;
  sellingPrice: number;
  mrp?: number | null;
  currency?: string;
  marketingEligible?: boolean;
};

type Page<T> = {
  items: T[];
  totalPages: number;
  total: number;
};

export const defaultDynamicCollection: Config = {
  collectionId: "",
  productCount: 6,
  columns: 3,
  showPrice: true,
  showMrp: true,
  showDiscount: true,
  showButton: true,
};

const input =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm";

async function request<T>(
  path: string,
  signal: AbortSignal
): Promise<T> {
  const response = await fetch("/api/proxy" + path, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(
      result?.message || "Unable to load collection."
    );
  }

  return result.data as T;
}

function safeUrl(value?: string) {
  try {
    const url = new URL(value || "");
    return url.protocol === "https:" &&
      !url.username && !url.password
      ? url.href : "";
  } catch {
    return "";
  }
}

function money(value: number, currency?: string) {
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

export function DynamicCollectionEditor({
  organizationId,
  block,
  onChange,
}: {
  organizationId: string;
  block: EmailDesignBlock;
  onChange: (value: Partial<EmailDesignBlock>) => void;
}) {
  const config =
    block.dynamicCollection || defaultDynamicCollection;

  const [collections, setCollections] =
    useState<Collection[]>([]);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const base = "/product-collections/admin/" +
    encodeURIComponent(organizationId);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [organizationId, base, refresh];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    if (Boolean(organizationId)) {
    setCollections([]);
    setListError("");
    }
  }
  useEffect(() => {
    if (!organizationId) return;

    const controller = new AbortController();

    async function load() {
      try {
        const all: Collection[] = [];

        for (let page = 1; page <= 10; page++) {
          const data = await request<Page<Collection>>(
            base + "?page=" + page + "&limit=100",
            controller.signal
          );

          all.push(...data.items);

          if (page >= data.totalPages) break;
        }

        if (!controller.signal.aborted) {
          setCollections(
            all.filter(item => item.status === "active")
          );
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setListError(
            e instanceof Error ? e.message : "Request failed."
          );
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [organizationId, base, refresh]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [
    organizationId,
    base,
    config.collectionId,
    config.productCount,
    refresh,
  ];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setProducts([]); setError(""); setLoading(Boolean(organizationId && config.collectionId));
  }
  useEffect(() => {

    if (!organizationId || !config.collectionId) return;

    const controller = new AbortController();

    request<Page<Product>>(
      base + "/" +
      encodeURIComponent(config.collectionId) +
      "/products?page=1&limit=" + config.productCount,
      controller.signal
    ).then(data => {
      if (!controller.signal.aborted) {
        setProducts(data.items);
      }
    }).catch(e => {
      if (!controller.signal.aborted) {
        setError(
          e instanceof Error ? e.message : "Preview failed."
        );
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();

  }, [
    organizationId,
    base,
    config.collectionId,
    config.productCount,
    refresh,
  ]);

  function update(value: Partial<Config>) {
    onChange({
      dynamicCollection: {
        ...config,
        ...value,
      },
    });
  }

  const toggles = [
    ["showPrice", "Show selling price"],
    ["showMrp", "Show original MRP"],
    ["showDiscount", "Show discount percentage"],
    ["showButton", "Show Shop Now button"],
  ] as const;

  return (
    <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
        <Package size={18}/>
        Dynamic Product Collection
      </div>

      <p className="text-xs text-gray-600">
        Products are automatically selected from the
        current collection whenever a campaign executes.
      </p>

      <label className="block space-y-1 text-xs font-medium">
        <span>Product Collection</span>

        <select
          className={input}
          value={config.collectionId}
          onChange={e => update({
            collectionId: e.target.value,
          })}
        >
          <option value="">Select collection</option>

          {config.collectionId &&
           !collections.some(
             c => c._id === config.collectionId
           ) && (
            <option value={config.collectionId}>
              Current collection
            </option>
          )}

          {collections.map(collection => (
            <option
              key={collection._id}
              value={collection._id}
            >
              {collection.name} ({collection.collectionType})
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-xs font-medium">
          <span>Number of Products</span>

          <select
            className={input}
            value={config.productCount}
            onChange={e => update({
              productCount: Number(e.target.value),
            })}
          >
            {Array.from({length: 24}, (_, i) => i + 1)
              .map(count => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
          </select>
        </label>

        <label className="space-y-1 text-xs font-medium">
          <span>Products per Row</span>

          <select
            className={input}
            value={config.columns}
            onChange={e => update({
              columns: Number(e.target.value) as 1 | 2 | 3,
            })}
          >
            <option value={1}>1 Product</option>
            <option value={2}>2 Products</option>
            <option value={3}>3 Products</option>
          </select>
        </label>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {toggles.map(([key, label]) => (
          <label
            key={key}
            className="flex items-center gap-2 text-xs"
          >
            <input
              type="checkbox"
              checked={config[key]}
              onChange={e => update({
                [key]: e.target.checked,
              })}
            />
            {label}
          </label>
        ))}
      </div>

      <label className="flex items-center gap-2 text-xs">
        Button Colour
        <input
          type="color"
          value={block.color}
          onChange={e => onChange({
            color: e.target.value,
          })}
        />
      </label>

      <div className="flex items-center justify-between border-t pt-3">
        <span className="text-xs font-semibold">
          Current Collection Preview
        </span>

        <button
          type="button"
          disabled={loading}
          onClick={() => setRefresh(n => n + 1)}
          className="inline-flex items-center gap-1 rounded-lg border bg-white px-2 py-1 text-xs"
        >
          <RefreshCw
            size={13}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {(listError || error) && (
        <p role="alert" className="text-xs text-red-700">
          {listError || error}
        </p>
      )}

      {loading && (
        <p className="text-xs text-gray-500">
          Loading collection products...
        </p>
      )}

      {!loading && !error && config.collectionId &&
       !products.length && (
        <p className="text-xs text-amber-700">
          No products match the current collection.
        </p>
      )}

      <div
        className="grid gap-2"
        style={{
          gridTemplateColumns:
            `repeat(${config.columns}, minmax(0, 1fr))`,
        }}
      >
        {products.map(product => {
          const image = safeUrl(product.primaryImage);

          const discounted =
            typeof product.mrp === "number" &&
            product.mrp > product.sellingPrice;

          const discount = discounted
            ? Math.round(
                (1 - product.sellingPrice / product.mrp!) * 100
              )
            : 0;

          return (
            <div
              key={product._id}
              className="min-w-0 space-y-2 rounded-lg border bg-white p-2 text-center"
            >
              {image && (
                <PreviewImage unoptimized width={600} height={800} style={{ width: "100%", height: "auto" }}
                  src={image}
                  alt={product.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="aspect-[3/4] w-full rounded object-contain"
                />
              )}

              <p className="break-words text-xs font-medium">
                {product.title}
              </p>

              {config.showDiscount && discount > 0 && (
                <p className="text-xs font-semibold text-emerald-700">
                  {discount}% OFF
                </p>
              )}

              {config.showPrice && (
                <div className="flex flex-wrap justify-center gap-1 text-xs">
                  {config.showMrp && discounted && (
                    <span className="text-gray-400 line-through">
                      {money(product.mrp!, product.currency)}
                    </span>
                  )}

                  <span className="font-semibold">
                    {money(product.sellingPrice, product.currency)}
                  </span>
                </div>
              )}

              {config.showButton &&
               safeUrl(product.productUrl) && (
                <div
                  className="rounded px-2 py-2 text-xs text-white"
                  style={{backgroundColor: block.color}}
                >
                  Shop Now
                </div>
              )}

              {!product.marketingEligible && (
                <p className="text-[10px] text-amber-700">
                  Internal preview only
                </p>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-gray-500">
        Preview uses the current collection. Live campaigns
        select marketing-eligible products at execution.
      </p>
    </div>
  );
}
