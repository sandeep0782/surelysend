import { tenantRouteAccess } from "../middleware/tenantRouteAccess.js";
import { Router, Request, Response } from "express";
import { z } from "zod";

import {
  authenticateUser,
} from "../middleware/authMiddleware.js";

import { Organization } from "../models/Organization.js";
import { MarketingProduct } from "../models/MarketingProduct.js";
import { OrganizationIntegration } from "../models/OrganizationIntegration.js";
import { MarketingProductCollection } from "../models/MarketingProductCollection.js";

import {
  resolveCollectionProducts,
  getCollectionProducts,
} from "../services/marketingProductCollectionService.js";

const router = Router();

router.use(authenticateUser, tenantRouteAccess("collections"));

router.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");

  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    if (
      req.get("sec-fetch-site") === "cross-site" ||
      !req.is("application/json")
    ) {
      res.status(403).json({
        success: false,
        message: "A same-origin JSON request is required.",
      });
      return;
    }
  }

  next();
});

const idSchema = z.string().regex(/^[a-fA-F0-9]{24}$/);

const stringList = z.array(
  z.string().trim().min(1).max(250)
).max(100);

const nullableNumber =
  z.number().finite().nonnegative().nullable();

const rulesSchema = z.object({
  integrationIds: z.array(idSchema).max(100).default([]),
  brands: stringList.default([]),
  categories: stringList.default([]),
  colors: stringList.default([]),
  fabrics: stringList.default([]),
  occasions: stringList.default([]),
  seasons: stringList.default([]),
  tags: stringList.default([]),
  minPrice: nullableNumber.default(null),
  maxPrice: nullableNumber.default(null),
  currency: z.string().regex(/^[A-Z]{3}$/).default("INR"),
  minDiscount: z.number().min(0).max(100).nullable().default(null),
  minInventory: nullableNumber.default(null),
  minSalesQuantity: nullableNumber.default(null),
  newArrivalDays: z.number().int().min(1).max(3650)
    .nullable().default(null),
  featuredOnly: z.boolean().default(false),
  eligibleOnly: z.boolean().default(true),
  stockStatus: z.enum([
    "any", "in_stock", "out_of_stock", "unknown",
  ]).default("any"),
}).strict();

const collectionSchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000).default(""),
  collectionType: z.enum(["manual", "dynamic"]),
  productIds: z.array(idSchema).max(5000).default([]),
  rules: rulesSchema.default(() => rulesSchema.parse({})),
  sortBy: z.enum([
    "newest", "oldest", "price_low", "price_high",
    "discount_high", "bestselling",
    "inventory_high", "manual",
  ]).default("newest"),
  productLimit: z.number().int().min(1).max(5000).default(100),
  coverImage: z.string().max(2000).refine(value => {
    if (!value) return true;

    try {
      const url = new URL(value);
      return url.protocol === "https:" &&
        !url.username && !url.password;
    } catch {
      return false;
    }
  }).default(""),
  status: z.enum([
    "active", "inactive", "archived",
  ]).default("active"),
}).strict();

function fail(res: Response, status: number, message: string) {
  res.status(status).json({ success: false, message });
}

function ok(res: Response, data: unknown, status = 200) {
  res.status(status).json({ success: true, data });
}

function wrap(
  handler: (req: Request, res: Response) => Promise<void>
) {
  return (req: Request, res: Response) => {
    handler(req, res).catch(error => {
      if (res.headersSent) return;

      if (error?.code === 11000) {
        fail(res, 409, "Collection name already exists.");
        return;
      }

      fail(res, 500, "Unable to complete collection operation.");
    });
  };
}

async function organizationAvailable(
  req: Request,
  res: Response
): Promise<string | null> {
  const parsed = idSchema.safeParse(req.params.organizationId);

  if (!parsed.success) {
    fail(res, 400, "Invalid organization ID.");
    return null;
  }

  const exists = await Organization.exists({
    _id: parsed.data,
    status: "active",
  });

  if (!exists) {
    fail(res, 404, "Active organization not found.");
    return null;
  }

  return parsed.data;
}

async function findCollection(req: Request, res: Response) {
  const organizationId = await organizationAvailable(req, res);

  if (!organizationId) return null;

  const parsed = idSchema.safeParse(req.params.collectionId);

  if (!parsed.success) {
    fail(res, 400, "Invalid collection ID.");
    return null;
  }

  const item = await MarketingProductCollection.findOne({
    _id: parsed.data,
    organization: organizationId,
  });

  if (!item) {
    fail(res, 404, "Product collection not found.");
    return null;
  }

  return item;
}

async function validateSelection(
  organizationId: string,
  data: z.infer<typeof collectionSchema>
): Promise<string | null> {
  const rules = data.rules;

  if (
    rules.minPrice !== null &&
    rules.maxPrice !== null &&
    rules.minPrice > rules.maxPrice
  ) {
    return "Minimum price cannot exceed maximum price.";
  }

  if (data.collectionType === "dynamic" &&
      data.sortBy === "manual") {
    return "Manual sorting requires a manual collection.";
  }

  data.productIds = [...new Set(
    data.productIds.map(id => id.toLowerCase())
  )];

  rules.integrationIds = [...new Set(
    rules.integrationIds.map(id => id.toLowerCase())
  )];

  if (data.collectionType === "dynamic") {
    data.productIds = [];
  }

  if (data.productIds.length) {
    const count = await MarketingProduct.countDocuments({
      organization: organizationId,
      _id: { $in: data.productIds },
    });

    if (count !== data.productIds.length) {
      return "One or more selected products are unavailable.";
    }
  }

  if (rules.integrationIds.length) {
    const count = await OrganizationIntegration.countDocuments({
      organization: organizationId,
      _id: { $in: rules.integrationIds },
    });

    if (count !== rules.integrationIds.length) {
      return "One or more selected integrations are unavailable.";
    }
  }

  return null;
}

function pagination(req: Request) {
  return {
    page: Math.max(1, Math.min(
      5000, parseInt(String(req.query.page || "1"), 10) || 1
    )),
    limit: Math.max(1, Math.min(
      100, parseInt(String(req.query.limit || "25"), 10) || 25
    )),
  };
}

// List organization collections.
router.get("/admin/:organizationId", wrap(async (req, res) => {
  const organizationId = await organizationAvailable(req, res);
  if (!organizationId) return;

  const { page, limit } = pagination(req);

  const filter: Record<string, any> = {
    organization: organizationId,
    status: { $ne: "archived" },
  };

  if (req.query.includeArchived === "true") {
    delete filter.status;
  }

  const [items, total] = await Promise.all([
    MarketingProductCollection.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketingProductCollection.countDocuments(filter),
  ]);

  ok(res, {
    items, total, page, limit,
    totalPages: Math.ceil(total / limit),
  });
}));

// Catalog products available for manual selection.
router.get("/admin/:organizationId/products", wrap(async (req, res) => {
  const organizationId = await organizationAvailable(req, res);
  if (!organizationId) return;

  const { page, limit } = pagination(req);

  const filter: Record<string, any> = {
    organization: organizationId,
  };

  const search = String(req.query.search || "")
    .trim().slice(0, 100);

  if (search) {
    const escaped = search.replace(
      /[.*+?^${}()|[\]\\]/g, "\\$&"
    );

    filter.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { sku: { $regex: escaped, $options: "i" } },
      { brand: { $regex: escaped, $options: "i" } },
    ];
  }

  const integrationId = String(req.query.integrationId || "");

  if (integrationId) {
    if (!idSchema.safeParse(integrationId).success) {
      fail(res, 400, "Invalid integration ID.");
      return;
    }

    filter.integration = integrationId;
  }

  if (req.query.eligibleOnly === "true") {
    filter.marketingEligible = true;
    filter.status = "active";
  }

  const [items, total] = await Promise.all([
    MarketingProduct.find(filter)
      .select(
        "title sku brand category primaryImage sellingPrice " +
        "mrp currency status marketingEligible integration " +
        "availableInventory discountPercentage"
      )
      .sort({ sourceCreatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketingProduct.countDocuments(filter),
  ]);

  ok(res, {
    items, total, page, limit,
    totalPages: Math.ceil(total / limit),
  });
}));

// Database-populated collection filter options.
router.get("/admin/:organizationId/options", wrap(async (req, res) => {
  const organizationId = await organizationAvailable(req, res);
  if (!organizationId) return;

  const fields = [
    "brand", "category", "color", "fabric",
    "occasion", "season", "tags",
  ];

  const options = await Promise.all(
    fields.map(async field => {
      const values = await MarketingProduct.distinct(field, {
        organization: organizationId,
      });

      return [
        field,
        values.filter(value =>
          typeof value === "string" && value.trim()
        ).sort().slice(0, 500),
      ];
    })
  );

  const integrations = await OrganizationIntegration.find({
    organization: organizationId,
  }).select("name status").sort({ name: 1 }).lean();

  ok(res, {
    ...Object.fromEntries(options),
    integrations,
  });
}));

// Preview a collection before saving.
router.post("/admin/:organizationId/preview", wrap(async (req, res) => {
  const organizationId = await organizationAvailable(req, res);
  if (!organizationId) return;

  const parsed = collectionSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Invalid collection settings.");
    return;
  }

  const error = await validateSelection(organizationId, parsed.data);

  if (error) {
    fail(res, 400, error);
    return;
  }

  const result = await resolveCollectionProducts(
    organizationId,
    { ...parsed.data, organization: organizationId },
    { purpose: "preview", ...pagination(req) }
  );

  ok(res, result);
}));

// Create a collection.
router.post("/admin/:organizationId", wrap(async (req, res) => {
  const organizationId = await organizationAvailable(req, res);
  if (!organizationId) return;

  const parsed = collectionSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Invalid collection settings.");
    return;
  }

  const error = await validateSelection(organizationId, parsed.data);

  if (error) {
    fail(res, 400, error);
    return;
  }

  const count = await MarketingProductCollection.countDocuments({
    organization: organizationId,
  });

  if (count >= 1000) {
    fail(res, 400, "Organization collection limit reached.");
    return;
  }

  const item = await MarketingProductCollection.create({
    ...parsed.data,
    organization: organizationId,
  });

  ok(res, item, 201);
}));

// Retrieve collection settings.
router.get(
  "/admin/:organizationId/:collectionId",
  wrap(async (req, res) => {
    const item = await findCollection(req, res);
    if (!item) return;
    ok(res, item);
  })
);

// Update a collection.
router.patch(
  "/admin/:organizationId/:collectionId",
  wrap(async (req, res) => {
    const item = await findCollection(req, res);
    if (!item) return;

    const parsed = collectionSchema.safeParse(req.body);

    if (!parsed.success) {
      fail(res, 400, "Complete collection settings are required.");
      return;
    }

    const error = await validateSelection(
      String(item.organization), parsed.data
    );

    if (error) {
      fail(res, 400, error);
      return;
    }

    const updated = await MarketingProductCollection.findOneAndUpdate(
      {
        _id: item._id,
        organization: item.organization,
        updatedAt: item.updatedAt,
      },
      { $set: parsed.data },
      { new: true, runValidators: true }
    );

    if (!updated) {
      fail(res, 409, "Collection changed. Reload and try again.");
      return;
    }

    ok(res, updated);
  })
);

// Resolve current collection membership.
router.get(
  "/admin/:organizationId/:collectionId/products",
  wrap(async (req, res) => {
    const item = await findCollection(req, res);
    if (!item) return;

    const result = await getCollectionProducts(
      String(item.organization),
      String(item._id),
      { purpose: "preview", ...pagination(req) }
    );

    ok(res, result);
  })
);

// Archive without deleting collection or product records.
router.post(
  "/admin/:organizationId/:collectionId/archive",
  wrap(async (req, res) => {
    const item = await findCollection(req, res);
    if (!item) return;

    const updated = await MarketingProductCollection.findOneAndUpdate(
      {
        _id: item._id,
        organization: item.organization,
        updatedAt: item.updatedAt,
      },
      { $set: { status: "archived" } },
      { new: true, runValidators: true }
    );

    if (!updated) {
      fail(res, 409, "Collection changed. Reload and try again.");
      return;
    }

    ok(res, updated);
  })
);

export default router;
