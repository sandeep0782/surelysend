"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { EmailDesignBlock } from "@/lib/email-campaign-api";

type Product = {
  _id: string;
  title: string;
  primaryImage?: string;
  productUrl?: string;
  sellingPrice: number;
  mrp?: number | null;
  currency: string;
  status: string;
  marketingEligible?: boolean;
};

type ProductPage = {
  items: Product[];
  totalPages: number;
};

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

async function loadCollection(
  organizationId: string,
  collectionId: string,
  signal: AbortSignal
) {
  const products = new Map<string, Product>();

  const base =
    "/api/proxy/product-collections/admin/" +
    encodeURIComponent(organizationId) + "/" +
    encodeURIComponent(collectionId) + "/products";

  for (let page = 1; page <= 50; page++) {
    const response = await fetch(
      base + "?page=" + page + "&limit=100",
      {
        credentials: "same-origin",
        cache: "no-store",
        signal,
      }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.success) {
      throw new Error(
        result?.message || "Unable to refresh collection."
      );
    }

    const data = result.data as ProductPage;

    if (!Array.isArray(data.items)) {
      throw new Error("Invalid collection response.");
    }

    for (const product of data.items) {
      products.set(String(product._id), product);
    }

    if (page >= data.totalPages) break;
  }

  return products;
}

export function EmailCatalogRefresh({
  organizationId,
  blocks,
  onChange,
}: {
  organizationId: string;
  blocks: EmailDesignBlock[];
  onChange: (blocks: EmailDesignBlock[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");

  const latestBlocks = useRef(blocks);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    latestBlocks.current = blocks;
  }, [blocks]);

  useEffect(() => {
    return () => controller.current?.abort();
  }, []);

  const linked = blocks.filter(
    block => block.catalogProductId &&
      block.catalogCollectionId
  );

  async function refreshProducts() {
    if (busy || !linked.length) return;

    const abort = new AbortController();
    controller.current = abort;

    setBusy(true);
    setError("");
    setMessage("");
    setWarnings([]);

    try {
      const original = latestBlocks.current;

      const collectionIds = [...new Set(
        original
          .filter(b => b.catalogProductId &&
            b.catalogCollectionId)
          .map(b => b.catalogCollectionId!)
      )];

      const collections = new Map<
        string, Map<string, Product>
      >();

      for (const id of collectionIds) {
        collections.set(
          id,
          await loadCollection(
            organizationId,
            id,
            abort.signal
          )
        );
      }

      if (abort.signal.aborted) return;

      if (latestBlocks.current !== original) {
        throw new Error(
          "Template changed during refresh. Please refresh again."
        );
      }

      let updated = 0;
      let unchanged = 0;
      let unavailable = 0;

      const notices: string[] = [];

      const next = original.map(block => {
        if (
          !block.catalogProductId ||
          !block.catalogCollectionId
        ) {
          return block;
        }

        const product = collections
          .get(block.catalogCollectionId)
          ?.get(block.catalogProductId);

        if (
          !product ||
          !Number.isFinite(product.sellingPrice) ||
          product.sellingPrice < 0
        ) {
          unavailable++;

          notices.push(
            block.content +
            ": missing from current collection or invalid price."
          );

          return block;
        }

        const currency = product.currency || "INR";

        const showPrice =
          (block.catalogDisplay?.showPrice ?? Boolean(block.price)) &&
          block.advancedCard?.showPrice !== false;

        const showMrp = block.catalogDisplay?.showMrp ?? Boolean(block.mrp);

        const showDiscount = block.catalogDisplay?.showDiscount ??
          /\s*·\s*\d+%\s*OFF\s*$/i.test(block.content);

        const hasDiscount =
          typeof product.mrp === "number" &&
          product.mrp > product.sellingPrice;

        const discount = hasDiscount
          ? Math.round(
              (1 - product.sellingPrice / product.mrp!) * 100
            )
          : 0;

        const title = product.title
          .replace(/[{}]/g, "")
          .trim()
          .slice(0, 900);

        const image = safeUrl(product.primaryImage);
        const link = safeUrl(product.productUrl);

        if (
          product.status !== "active" ||
          product.marketingEligible !== true ||
          !image || !link
        ) {
          unavailable++;

          notices.push(
            title + ": internal preview only; not marketing eligible."
          );
        }

        const refreshed: EmailDesignBlock = {
          ...block,
          content: title +
            (showDiscount && discount > 0
              ? " · " + discount + "% OFF"
              : ""),
          image,
          link,
          price: showPrice
            ? money(product.sellingPrice, currency)
            : "",
          mrp: showPrice && showMrp && hasDiscount
            ? money(product.mrp!, currency)
            : "",
          catalogSnapshot: {
            sellingPrice: product.sellingPrice,
            mrp: product.mrp ?? null,
            currency,
          },
        };

        if (
          JSON.stringify(refreshed) === JSON.stringify(block)
        ) {
          unchanged++;
          return block;
        }

        updated++;
        return refreshed;
      });

      if (updated) onChange(next);

      setWarnings(notices);

      setMessage(
        updated + " updated · " +
        unchanged + " unchanged · " +
        unavailable + " unavailable or ineligible"
      );

    } catch (e) {
      if (!abort.signal.aborted) {
        setError(
          e instanceof Error ? e.message : "Refresh failed."
        );
      }
    } finally {
      if (!abort.signal.aborted) setBusy(false);
    }
  }

  if (!linked.length) return null;

  return (
    <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-emerald-900">
            Connected Catalog Products
          </p>
          <p className="text-xs text-emerald-700">
            {linked.length} linked product cards
          </p>
        </div>

        <button
          type="button"
          disabled={busy || !organizationId}
          onClick={refreshProducts}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-medium text-emerald-700 disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={busy ? "animate-spin" : ""}
          />
          {busy ? "Refreshing..." : "Refresh Catalog Products"}
        </button>
      </div>

      <p className="text-xs text-gray-600">
        Updates product titles, images, links and prices
        from the synchronized catalog. Save the template
        after refreshing.
      </p>

      {message && (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {message}
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {!!warnings.length && (
        <details open className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-amber-800">
            Product availability warnings ({warnings.length})
          </summary>

          <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-xs text-amber-900">
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
