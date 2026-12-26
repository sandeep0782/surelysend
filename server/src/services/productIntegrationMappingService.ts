type JsonObject = Record<string, unknown>;
type FieldMapping = Record<string, string> | Map<string, string>;

export interface ProductMappingOptions {
  websiteUrl: string;
  currency?: string;
  fieldMapping?: FieldMapping;
}

export const defaultProductFieldMapping: Record<string, string> = {
  externalProductId: "_id",
  sku: "metadata.vendorSkuCode",
  title: "title",
  slug: "slug",
  description: "description",
  brand: "brand",
  category: "category",
  subcategory: "subcategory",
  collections: "collectionName",
  tags: "tags",
  gender: "gender",
  currency: "currency",
  mrp: "mrp",
  sellingPrice: "finalPrice",
  inventory: "inventory",
  reservedInventory: "reservedInventory",
  color: "color",
  fabric: "sareeFabric",
  occasion: "occasion",
  season: "season",
  styleId: "styleId",
  groupId: "groupId",
  isFeatured: "isFeatured",
  rating: "rating",
  reviewCount: "numReviews",
  sourceActive: "isActive",
  availableInventory: "availableInventory",
  images: "images",
  primaryImage: "primaryImage",
  videos: "videos",
  productUrl: "productUrl",
  salesQuantity: "salesQuantity",
  status: "publishStatus",
  sourceCreatedAt: "createdAt",
  sourceUpdatedAt: "updatedAt",
};

function isObject(value: unknown): value is JsonObject {
  return Boolean(
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

export function readProductField(
  source: unknown,
  path: string
): unknown {
  if (!path || path.length > 250) return undefined;

  const segments = path.split(".");

  if (segments.length > 20) return undefined;

  let value: unknown = source;

  for (const segment of segments) {
    if (
      !segment ||
      ["__proto__", "prototype", "constructor"].includes(segment)
    ) {
      return undefined;
    }

    if (
      value === null ||
      typeof value !== "object" ||
      !Object.prototype.hasOwnProperty.call(value, segment)
    ) {
      return undefined;
    }

    value = (value as JsonObject)[segment];
  }

  return value;
}

function text(value: unknown, max = 500): string {
  if (typeof value === "string") {
    return value.trim().slice(0, max);
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  if (isObject(value)) {
    for (const key of ["name", "title", "label"]) {
      if (typeof value[key] === "string") {
        return String(value[key]).trim().slice(0, max);
      }
    }
  }

  return "";
}

function numeric(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") {
    return null;
  }

  if (typeof value === "string" && !value.trim()) {
    return null;
  }

  const result = Number(value);

  return Number.isFinite(result) && result >= 0
    ? result
    : null;
}

function dateValue(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function stringList(value: unknown): string[] {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];

  return [...new Set(
    items.map(item => text(item, 250)).filter(Boolean)
  )].slice(0, 100);
}

function publicUrl(value: unknown, websiteUrl: string): string {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }

  try {
    const url = new URL(value.trim(), websiteUrl);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.href.length > 2000
    ) {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}

function mediaList(
  value: unknown,
  websiteUrl: string
): string[] {
  const items = Array.isArray(value) ? value : [value];

  const urls = items.map(item => {
    if (typeof item === "string") {
      return publicUrl(item, websiteUrl);
    }

    if (isObject(item)) {
      return publicUrl(
        item.url || item.src || item.secure_url || item.imageUrl,
        websiteUrl
      );
    }

    return "";
  });

  return [...new Set(urls.filter(Boolean))].slice(0, 50);
}

function productStatus(
  value: unknown
): "active" | "inactive" | "archived" {
  if (value === true) return "active";

  const status = text(value).toLowerCase();

  if ([
    "active",
    "published",
    "publish",
    "live",
    "approved",
  ].includes(status)) {
    return "active";
  }

  if (["archived", "deleted"].includes(status)) {
    return "archived";
  }

  return "inactive";
}

export function normalizeMarketingProduct(
  source: unknown,
  options: ProductMappingOptions
) {
  if (!isObject(source)) {
    throw new Error("Product record must be an object.");
  }

  const customMapping =
    options.fieldMapping instanceof Map
      ? Object.fromEntries(options.fieldMapping)
      : options.fieldMapping || {};

  const mapping = {
    ...defaultProductFieldMapping,
    ...customMapping,
  };

  function get(field: string): unknown {
    return readProductField(source, mapping[field] || "");
  }

  const externalProductId = text(get("externalProductId"), 250);
  const title = text(get("title"), 500);

  if (!externalProductId || !title) {
    throw new Error("Product ID or title is missing.");
  }

  const sellingPrice = numeric(get("sellingPrice"));

  if (sellingPrice === null) {
    throw new Error("Product selling price is missing or invalid.");
  }

  const mrp = numeric(get("mrp"));
  const inventory = numeric(get("inventory"));
  const reservedInventory = numeric(get("reservedInventory"));
  const availableInventory =
    numeric(get("availableInventory")) ??
    (inventory === null
      ? null
      : Math.max(0, inventory - (reservedInventory ?? 0)));

  const slug = text(get("slug"), 500);

  const sourceStatus = productStatus(get("status"));
  const sourceActive = get("sourceActive");

  const explicitlyInactive =
    sourceActive === false ||
    sourceActive === 0 ||
    ["false", "0", "inactive", "disabled"].includes(
      text(sourceActive).toLowerCase()
    );

  const status = sourceStatus === "active" && explicitlyInactive
    ? "inactive"
    : sourceStatus;

  const discountPercentage =
    mrp !== null && mrp > 0 && mrp > sellingPrice
      ? Math.round((mrp - sellingPrice) / mrp * 10000) / 100
      : 0;

  const images = mediaList(
    get("images"),
    options.websiteUrl
  );

  const primaryImage =
    publicUrl(get("primaryImage"), options.websiteUrl) ||
    images[0] ||
    "";

  if (primaryImage && !images.includes(primaryImage)) {
    images.unshift(primaryImage);
  }

  const sourceCurrency = text(get("currency"), 3).toUpperCase();
  const defaultCurrency = (options.currency || "INR").toUpperCase();

  const currency = /^[A-Z]{3}$/.test(sourceCurrency)
    ? sourceCurrency
    : /^[A-Z]{3}$/.test(defaultCurrency)
      ? defaultCurrency
      : "INR";

  let productUrl = publicUrl(
    get("productUrl"),
    options.websiteUrl
  );

  const urlPattern = customMapping.config_productUrlPattern || "";

  if (!productUrl && urlPattern.startsWith("/") &&
      !urlPattern.startsWith("//") &&
      !urlPattern.includes("\\\\")) {
    const values: Record<string, string> = {
      slug,
      id: externalProductId,
      sku: text(get("sku"), 250),
    };

    let valid = true;

    const candidate = urlPattern.replace(
      /\\{(slug|id|sku)\\}/g,
      (_, key: string) => {
        if (!values[key]) valid = false;
        return encodeURIComponent(values[key] || "");
      }
    );

    if (valid && !/[{}]/.test(candidate)) {
      const resolved = publicUrl(candidate, options.websiteUrl);

      if (resolved &&
          new URL(resolved).origin ===
          new URL(options.websiteUrl).origin) {
        productUrl = resolved;
      }
    }
  }

  const marketingEligible =
    status === "active" &&
    availableInventory !== null &&
    availableInventory > 0 &&
    sellingPrice > 0 &&
    Boolean(productUrl) &&
    Boolean(primaryImage);

  return {
    externalProductId,
    title,
    sku: text(get("sku"), 250),
    slug,
    description: text(get("description"), 20000),
    brand: text(get("brand"), 250),
    category: text(get("category"), 250),
    subcategory: text(get("subcategory"), 250),
    collections: stringList(get("collections")),
    tags: stringList(get("tags")),
    gender: text(get("gender"), 100),
    currency,
    mrp,
    sellingPrice,
    discountPercentage,
    inventory,
    reservedInventory,
    availableInventory,
    color: text(get("color"), 250),
    fabric: text(get("fabric"), 250),
    occasion: text(get("occasion"), 250),
    season: text(get("season"), 250),
    styleId: text(get("styleId"), 250),
    groupId: text(get("groupId"), 250),
    isFeatured: get("isFeatured") === true ||
      text(get("isFeatured")).toLowerCase() === "true",
    rating: numeric(get("rating")),
    reviewCount: numeric(get("reviewCount")),
    marketingEligible,
    stockStatus: availableInventory === null
      ? "unknown"
      : availableInventory > 0
        ? "in_stock"
        : "out_of_stock",
    images,
    primaryImage,
    videos: mediaList(get("videos"), options.websiteUrl),
    productUrl,
    salesQuantity: numeric(get("salesQuantity")),
    status,
    sourceCreatedAt: dateValue(get("sourceCreatedAt")),
    sourceUpdatedAt: dateValue(get("sourceUpdatedAt")),
  };
}

export function extractProductRecords(
  payload: unknown,
  recordsPath?: string
): unknown[] {
  if (recordsPath !== undefined) {
    const records = recordsPath === ""
      ? payload
      : readProductField(payload, recordsPath);

    if (!Array.isArray(records)) {
      throw new Error("Configured product records path is invalid.");
    }

    return records;
  }

  if (Array.isArray(payload)) {
    return payload;
  }

  for (const path of [
    "products",
    "data.products",
    "data.items",
    "data.results",
    "data",
    "items",
    "results",
  ]) {
    const records = readProductField(payload, path);

    if (Array.isArray(records)) {
      return records;
    }
  }

  throw new Error("Product records were not found in API response.");
}
