import type { ClientSession } from "mongoose";
import { MarketingProduct } from "../models/MarketingProduct.js";
import { MarketingProductCollection } from "../models/MarketingProductCollection.js";
import { OrganizationIntegration } from "../models/OrganizationIntegration.js";
import { IntegrationSyncLog } from "../models/IntegrationSyncLog.js";

type CatalogBlock = {
  type?: string;
  catalogProductId?: string;
  catalogCollectionId?: string;
  catalogSnapshot?: {
    sellingPrice: number;
    mrp: number | null;
    currency: string;
  };
};

function validId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[a-f0-9]{24}$/i.test(value);
}

function validUrl(value: unknown) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function validateEmailCatalogProducts(
  organizationId: string,
  blocks: CatalogBlock[],
  purpose: "design" | "live",
  session?: ClientSession,
  refreshPricing = false
) {
  const linked = (blocks || []).filter(block =>
    block.catalogProductId !== undefined ||
    block.catalogCollectionId !== undefined ||
    block.catalogSnapshot !== undefined
  );

  if (!linked.length) return;

  if (!validId(organizationId) || linked.length > 50) {
    throw new Error("Invalid catalog template configuration.");
  }

  for (const block of linked) {
    if (
      !validId(block.catalogProductId) ||
      !validId(block.catalogCollectionId) ||
      !block.catalogSnapshot ||
      !["product", "advanced_card"].includes(block.type || "")
    ) {
      throw new Error("Incomplete catalog product reference.");
    }
  }

  const productIds = [...new Set(
    linked.map(block => block.catalogProductId!)
  )];

  const collectionIds = [...new Set(
    linked.map(block => block.catalogCollectionId!)
  )];

  const products = await MarketingProduct.find({
    organization: organizationId,
    _id: { $in: productIds },
  }).session(session || null).lean();

  const collections = await MarketingProductCollection.find({
    organization: organizationId,
    _id: { $in: collectionIds },
  }).session(session || null).lean();

  const productMap = new Map<string, any>(
    products.map((product: any) =>
      [String(product._id), product] as const
    )
  );

  const collectionMap = new Map<string, any>(
    collections.map((collection: any) =>
      [String(collection._id), collection] as const
    )
  );

  const integrationIds = [...new Set(
    products.map((product: any) => String(product.integration))
  )];

  const integrations = purpose === "live"
    ? await OrganizationIntegration.find({
        organization: organizationId,
        _id: { $in: integrationIds },
        status: "active",
        connectionStatus: "connected",
        syncStatus: "completed",
      }).session(session || null).lean()
    : [];

  const integrationMap = new Map<string, any>(
    integrations.map((integration: any) =>
      [String(integration._id), integration] as const
    )
  );

  const latestSyncIds = new Map<string, string>();

  if (purpose === "live") {
    for (const integration of integrations) {
      const log = await IntegrationSyncLog.findOne({
        organization: organizationId,
        integration: integration._id,
        status: "completed",
      }).sort({ completedAt: -1, _id: -1 })
        .session(session || null).lean();

      if (log) {
        latestSyncIds.set(
          String(integration._id),
          String(log.syncId)
        );
      }
    }
  }

  for (const block of linked) {
    const product = productMap.get(block.catalogProductId!);
    const collection = collectionMap.get(block.catalogCollectionId!);

    if (!product || !collection) {
      throw new Error(
        "Catalog product or collection is unavailable for this organization."
      );
    }

    if (purpose === "design") continue;

    const label = product.sku || product.title || String(product._id);

    if (collection.status !== "active") {
      throw new Error("Product collection is inactive: " + collection.name);
    }

    if (
      (
        process.env.EMAIL_CATALOG_ALLOW_DRAFT_PRODUCTS !== "true"
          ? (product.status !== "active" ||
             product.marketingEligible !== true)
          : !["active", "inactive"].includes(product.status)
      ) ||
      !(product.availableInventory > 0) ||
      !(product.sellingPrice > 0) ||
      !validUrl(product.primaryImage) ||
      (
        process.env.EMAIL_CATALOG_ALLOW_DRAFT_PRODUCTS !== "true" &&
        !validUrl(product.productUrl)
      )
    ) {
      throw new Error("Product is not marketing eligible: " + label);
    }

    const integrationId = String(product.integration);
    const integration = integrationMap.get(integrationId);
    const syncId = latestSyncIds.get(integrationId);

    const lastSyncedAt = integration?.lastSyncedAt
      ? new Date(integration.lastSyncedAt).getTime()
      : 0;

    if (
      !integration ||
      !Number.isFinite(lastSyncedAt) ||
      lastSyncedAt <= 0 ||
      Date.now() - lastSyncedAt > 24 * 60 * 60 * 1000 ||
      !syncId ||
      String(product.lastSeenSyncId || "") !== syncId
    ) {
      throw new Error(
        "Catalog synchronization is outdated. Sync products again: " + label
      );
    }

    const snapshot = block.catalogSnapshot!;

    if (!refreshPricing && (
      snapshot.sellingPrice !== product.sellingPrice ||
      snapshot.mrp !== (product.mrp ?? null) ||
      snapshot.currency !== product.currency
    )) {
      throw new Error(
        "Catalog pricing changed. Refresh the email product card: " + label
      );
    }
  }
}
