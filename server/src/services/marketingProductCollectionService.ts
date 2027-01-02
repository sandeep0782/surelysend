import mongoose, { type ClientSession } from "mongoose";

import { MarketingProduct } from "../models/MarketingProduct.js";
import { MarketingProductCollection } from "../models/MarketingProductCollection.js";
import { OrganizationIntegration } from "../models/OrganizationIntegration.js";

type SelectionPurpose = "preview" | "marketing";

function validId(value: unknown): boolean {
  return /^[a-fA-F0-9]{24}$/.test(String(value || ""));
}

function validNumber(value: unknown): value is number {
  return typeof value === "number" &&
    Number.isFinite(value) && value >= 0;
}

const sortOptions: Record<string, Record<string, 1 | -1>> = {
  newest: { sourceCreatedAt: -1, _id: -1 },
  oldest: { sourceCreatedAt: 1, _id: 1 },
  price_low: { sellingPrice: 1, _id: 1 },
  price_high: { sellingPrice: -1, _id: 1 },
  discount_high: { discountPercentage: -1, _id: 1 },
  bestselling: { salesQuantity: -1, _id: 1 },
  inventory_high: { availableInventory: -1, _id: 1 },
};

export async function resolveCollectionProducts(
  organizationId: string,
  collection: any,
  options: {
    purpose?: SelectionPurpose;
    page?: number;
    limit?: number;
    session?: ClientSession;
  } = {}
) {
  if (!validId(organizationId)) {
    throw new Error("Invalid organization ID.");
  }

  if (String(collection.organization) !== organizationId) {
    throw new Error("Collection does not belong to this organization.");
  }

  const purpose = options.purpose || "preview";
  const session = options.session || null;
  const rules = collection.rules || {};

  if (purpose === "marketing" && collection.status !== "active") {
    throw new Error("Collection is not active.");
  }

  const filter: Record<string, any> = {
    organization: new mongoose.Types.ObjectId(organizationId),
  };

  const conditions: Record<string, any>[] = [];

  const collectionLimit = Math.max(
    1,
    Math.min(5000, Math.floor(Number(collection.productLimit) || 100))
  );

  const page = Math.max(
    1,
    Math.min(5000, Math.floor(Number(options.page) || 1))
  );

  const limit = Math.max(
    1,
    Math.min(100, Math.floor(Number(options.limit) || 25))
  );

  const skip = (page - 1) * limit;

  // Manual collections retain their selected product IDs.
  if (collection.collectionType === "manual") {
    const productIds = [...new Set(
      (Array.isArray(collection.productIds)
        ? collection.productIds : [])
        .map((id: unknown) => String(id))
        .filter(validId)
    )].slice(0, 5000);

    filter._id = { $in: productIds };
  } else if (collection.collectionType === "dynamic") {
    const fieldRules = [
      ["brands", "brand"],
      ["categories", "category"],
      ["colors", "color"],
      ["fabrics", "fabric"],
      ["occasions", "occasion"],
      ["seasons", "season"],
      ["tags", "tags"],
    ];

    for (const [rule, field] of fieldRules) {
      const values = Array.isArray(rules[rule])
        ? rules[rule]
            .filter((value: unknown) => typeof value === "string")
            .map((value: string) => value.trim().slice(0, 250))
            .filter(Boolean)
            .slice(0, 100)
        : [];

      if (values.length) {
        filter[field] = { $in: values };
      }
    }

    if (Array.isArray(rules.integrationIds) &&
        rules.integrationIds.length) {
      filter.integration = {
        $in: rules.integrationIds
          .map((id: unknown) => String(id))
          .filter(validId),
      };
    }

    const price: Record<string, number> = {};

    if (validNumber(rules.minPrice)) {
      price.$gte = rules.minPrice;
    }

    if (validNumber(rules.maxPrice)) {
      price.$lte = rules.maxPrice;
    }

    if (Object.keys(price).length) {
      filter.sellingPrice = price;
      filter.currency = rules.currency || "INR";
    }

    if (validNumber(rules.minDiscount)) {
      filter.discountPercentage = {
        $gte: rules.minDiscount,
      };
    }

    if (validNumber(rules.minInventory)) {
      filter.availableInventory = {
        $gte: rules.minInventory,
      };
    }

    if (validNumber(rules.minSalesQuantity)) {
      filter.salesQuantity = {
        $gte: rules.minSalesQuantity,
      };
    }

    if (validNumber(rules.newArrivalDays) &&
        rules.newArrivalDays >= 1) {
      const days = Math.min(3650, rules.newArrivalDays);

      filter.sourceCreatedAt = {
        $gte: new Date(Date.now() - days * 86400000),
      };
    }

    if (rules.featuredOnly === true) {
      filter.isFeatured = true;
    }

    if (["in_stock", "out_of_stock", "unknown"]
        .includes(rules.stockStatus)) {
      filter.stockStatus = rules.stockStatus;
    }
  } else {
    throw new Error("Unsupported collection type.");
  }

  // Eligibility is mandatory for marketing selections.
  // Preview can include draft products when explicitly allowed.
  if (purpose === "marketing" || rules.eligibleOnly !== false) {
    conditions.push({
      ...(process.env.EMAIL_CATALOG_ALLOW_DRAFT_PRODUCTS === "true"
        ? { status: { $in: ["active", "inactive"] } }
        : { status: "active", marketingEligible: true }),
      availableInventory: { $gt: 0 },
      sellingPrice: { $gt: 0 },
      ...(process.env.EMAIL_CATALOG_ALLOW_DRAFT_PRODUCTS === "true"
        ? {}
        : { productUrl: { $regex: "^https://" } }),
      primaryImage: { $regex: "^https://" },
    });
  }

  if (purpose === "marketing") {
    const activeIntegrations =
      await OrganizationIntegration.find({
        organization: organizationId,
        status: "active",
        connectionStatus: "connected",
        syncStatus: "completed",
      }).select("_id").session(session).lean();

    conditions.push({
      integration: {
        $in: activeIntegrations.map(item => item._id),
      },
    });

    // Conservative freshness limit for marketing selection.
    conditions.push({
      lastSyncedAt: {
        $gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    });
  }

  if (conditions.length) {
    filter.$and = conditions;
  }

  const sortBy = String(collection.sortBy || "newest");

  if (sortBy === "bestselling") {
    conditions.push({
      salesQuantity: { $type: "number" },
    });
    filter.$and = conditions;
  }

  const matchedCount =
    await MarketingProduct.countDocuments(filter).session(session);

  const total = Math.min(matchedCount, collectionLimit);

  if (skip >= total) {
    return {
      items: [],
      total,
      matchedCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  const effectiveLimit = Math.min(limit, total - skip);

  let items: any[];

  if (collection.collectionType === "manual" &&
      sortBy === "manual") {
    const ids = (filter._id.$in as string[]).map(
      id => new mongoose.Types.ObjectId(id)
    );

    const order = new Map(
      ids.map((id, index) => [String(id), index])
    );

    const matchingIds = await MarketingProduct.find(filter)
      .select("_id")
      .session(session)
      .lean();

    const selectedIds = matchingIds
      .sort((a, b) =>
        (order.get(String(a._id)) ?? 0) -
        (order.get(String(b._id)) ?? 0)
      )
      .slice(skip, skip + effectiveLimit)
      .map(item => item._id);

    items = await MarketingProduct.find({
      ...filter,
      _id: { $in: selectedIds },
    }).session(session).lean();

    items.sort((a, b) =>
      (order.get(String(a._id)) ?? 0) -
      (order.get(String(b._id)) ?? 0)
    );
  } else {
    const sort = Object.prototype.hasOwnProperty.call(
      sortOptions, sortBy
    ) ? sortOptions[sortBy] : sortOptions.newest;

    items = await MarketingProduct.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(effectiveLimit)
      .session(session)
      .lean();
  }

  return {
    items,
    total,
    matchedCount,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getCollectionProducts(
  organizationId: string,
  collectionId: string,
  options: {
    purpose?: SelectionPurpose;
    page?: number;
    limit?: number;
    session?: ClientSession;
  } = {}
) {
  if (!validId(organizationId) || !validId(collectionId)) {
    throw new Error("Invalid organization or collection ID.");
  }

  const collection = await MarketingProductCollection.findOne({
    _id: collectionId,
    organization: organizationId,
  }).session(options.session || null).lean();

  if (!collection) {
    throw new Error("Product collection not found.");
  }

  return resolveCollectionProducts(
    organizationId,
    collection,
    options
  );
}
