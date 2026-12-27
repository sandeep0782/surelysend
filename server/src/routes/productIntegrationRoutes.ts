import { tenantRouteAccess } from "../middleware/tenantRouteAccess.js";

import { MarketingProduct } from "../models/MarketingProduct.js";
import {
  syncMarketingProducts,
} from "../services/productIntegrationSyncService.js";
import { Router, Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import {
  authenticateUser,
} from "../middleware/authMiddleware.js";

import { Organization } from "../models/Organization.js";
import { OrganizationIntegration } from "../models/OrganizationIntegration.js";
import { IntegrationSyncLog } from "../models/IntegrationSyncLog.js";

import {
  encryptProductIntegrationCredentials,
  decryptProductIntegrationCredentials,
} from "../services/productIntegrationCredentialService.js";

import {
  buildProductApiUrl,
  fetchProductApiJson,
} from "../services/productIntegrationHttpService.js";

const router = Router();

router.use(authenticateUser, tenantRouteAccess("integrations"));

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

function fail(res: Response, status: number, message: string) {
  res.status(status).json({ success: false, message });
}

function ok(res: Response, data: unknown, status = 200) {
  res.status(status).json({ success: true, data });
}

function validId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[a-fA-F0-9]{24}$/.test(value);
}

function wrap(
  handler: (req: Request, res: Response) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(() => {
      if (!res.headersSent) {
        fail(res, 500, "Unable to complete integration operation.");
      }
    });
  };
}

const credentialsSchema = z.object({
  token: z.string().max(8192).optional(),
  apiKey: z.string().max(8192).optional(),
  username: z.string().max(8192).optional(),
  password: z.string().max(8192).optional(),
}).strict();

const httpsUrl = z.string().trim().max(2000).url().refine(value => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username && !url.password && !url.hash;
  } catch {
    return false;
  }
}, "A public HTTPS URL is required.");

const integrationSchema = z.object({
  name: z.string().trim().min(1).max(150),
  provider: z.enum(["custom", "shopify", "woocommerce"]),
  websiteUrl: httpsUrl,
  apiBaseUrl: httpsUrl,
  productEndpoint: z.string().trim().min(1).max(2000),
  authType: z.enum(["none", "bearer", "api_key", "basic"]),
  apiKeyHeader: z.string().max(100).regex(
    /^(x-[a-z0-9-]*api[a-z0-9-]*key|api-key|apikey)$/i
  ),
  credentials: credentialsSchema.optional(),
  fieldMapping: z.record(
    z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,79}$/),
    z.string().max(250)
  ).refine(
    value => Object.keys(value).length <= 80,
    "Too many mapping fields."
  ).optional(),

  currency: z.string().trim().regex(/^[A-Za-z]{3}$/),
  status: z.enum(["active", "inactive"]),
  syncEnabled: z.boolean(),
  syncIntervalMinutes: z.number().int().min(15).max(1440),
}).strict();

const createSchema = integrationSchema.extend({
  provider: z.enum(["custom", "shopify", "woocommerce"])
    .default("custom"),
  productEndpoint: z.string().trim().min(1).max(2000)
    .default("/products"),
  authType: z.enum(["none", "bearer", "api_key", "basic"])
    .default("none"),
  apiKeyHeader: z.string().max(100).regex(
    /^(x-[a-z0-9-]*api[a-z0-9-]*key|api-key|apikey)$/i
  ).default("X-API-Key"),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/)
    .default("INR"),
  status: z.enum(["active", "inactive"]).default("inactive"),
  syncEnabled: z.boolean().default(false),
  syncIntervalMinutes: z.number().int().min(15).max(1440)
    .default(30),
});

const updateSchema = integrationSchema.partial();

function credentialsValid(
  authType: string,
  credentials: {
    token?: string;
    apiKey?: string;
    username?: string;
    password?: string;
  }
) {
  switch (authType) {
    case "none":
      return true;
    case "bearer":
      return Boolean(credentials.token);
    case "api_key":
      return Boolean(credentials.apiKey);
    case "basic":
      return Boolean(
        credentials.username &&
        credentials.password &&
        !credentials.username.includes(":")
      );
    default:
      return false;
  }
}

function publicIntegration(item: any) {
  const data = typeof item.toObject === "function"
    ? item.toObject({ flattenMaps: true })
    : {...item};

  const hasCredentials = Boolean(data.credentialsEncrypted);

  delete data.credentialsEncrypted;
  delete data.syncLeaseToken;
  delete data.syncLeaseUntil;
  delete data.__v;

  return {...data, hasCredentials};
}

async function organizationAvailable(
  req: Request,
  res: Response
): Promise<string | null> {
  const organizationId = req.params.organizationId;

  if (!validId(organizationId)) {
    fail(res, 400, "Invalid organization ID.");
    return null;
  }

  const exists = await Organization.exists({
    _id: organizationId,
    status: "active",
  });

  if (!exists) {
    fail(res, 404, "Active organization not found.");
    return null;
  }

  return organizationId;
}

async function findIntegration(req: Request, res: Response) {
  const organizationId = await organizationAvailable(req, res);

  if (!organizationId) return null;

  if (!validId(req.params.integrationId)) {
    fail(res, 400, "Invalid integration ID.");
    return null;
  }

  const item = await OrganizationIntegration.findOne({
    _id: req.params.integrationId,
    organization: organizationId,
  }).select("+credentialsEncrypted");

  if (!item) {
    fail(res, 404, "Integration not found.");
    return null;
  }

  return item;
}

router.get("/admin/:organizationId", wrap(async (req, res) => {
  const organizationId = await organizationAvailable(req, res);

  if (!organizationId) return;

  const items = await OrganizationIntegration.find({
    organization: organizationId,
  })
    .select("+credentialsEncrypted")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  ok(res, req.authUser?.role === "super-admin"
    ? items.map(publicIntegration)
    : items.map(item => ({ _id: item._id, name: item.name, status: item.status,
        connectionStatus: item.connectionStatus, syncStatus: item.syncStatus,
        lastSyncedAt: item.lastSyncedAt })));
}));

router.post("/admin/:organizationId", wrap(async (req, res) => {
  const organizationId = await organizationAvailable(req, res);

  if (!organizationId) return;

  const parsed = createSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Invalid integration settings.");
    return;
  }

  const { credentials = {}, ...settings } = parsed.data;

  if (!credentialsValid(settings.authType, credentials)) {
    fail(res, 400, "Required API credentials are missing.");
    return;
  }

  if (settings.status === "active" || settings.syncEnabled) {
    fail(res, 400, "Save and verify the integration before activation.");
    return;
  }

  try {
    buildProductApiUrl(settings);
  } catch {
    fail(res, 400, "Invalid product API URL or endpoint.");
    return;
  }

  const count = await OrganizationIntegration.countDocuments({
    organization: organizationId,
  });

  if (count >= 100) {
    fail(res, 400, "Organization integration limit reached.");
    return;
  }

  const id = new mongoose.Types.ObjectId();

  let encrypted = "";

  try {
    if (settings.authType !== "none") {
      encrypted = encryptProductIntegrationCredentials(
        organizationId,
        String(id),
        credentials
      );
    }
  } catch {
    fail(res, 400, "Unable to secure API credentials.");
    return;
  }

  try {
    const item = await OrganizationIntegration.create({
      _id: id,
      organization: organizationId,
      ...settings,
      currency: settings.currency.toUpperCase(),
      credentialsEncrypted: encrypted,
      connectionStatus: "unverified",
      syncEnabled: false,
      status: "inactive",
    });

    ok(res, publicIntegration(item), 201);
  } catch (error: any) {
    if (error?.code === 11000) {
      fail(res, 409, "Integration name already exists.");
      return;
    }
    throw error;
  }
}));

router.get(
  "/admin/:organizationId/:integrationId",
  wrap(async (req, res) => {
    const item = await findIntegration(req, res);
    if (!item) return;
    ok(res, publicIntegration(item));
  })
);

router.patch(
  "/admin/:organizationId/:integrationId",
  wrap(async (req, res) => {
    const item = await findIntegration(req, res);
    if (!item) return;

    const parsed = updateSchema.safeParse(req.body);

    if (!parsed.success) {
      fail(res, 400, "Invalid integration settings.");
      return;
    }

    if (item.syncStatus === "running") {
      fail(res, 409, "Wait until synchronization is complete.");
      return;
    }

    const { credentials, ...settings } = parsed.data;
    const next = {...item.toObject(), ...settings};

    try {
      buildProductApiUrl(next);
    } catch {
      fail(res, 400, "Invalid product API URL or endpoint.");
      return;
    }

    const authChanged =
      settings.authType !== undefined &&
      settings.authType !== item.authType;


    if (
      settings.apiBaseUrl !== undefined &&
      settings.apiBaseUrl !== item.apiBaseUrl &&
      next.authType !== "none" &&
      credentials === undefined
    ) {
      fail(res, 400, "Enter API credentials again when changing the API base URL.");
      return;
    }

    let encrypted = item.credentialsEncrypted || "";

    try {
      const secret = credentials !== undefined
        ? credentials
        : authChanged
          ? {}
          : decryptProductIntegrationCredentials(
              String(item.organization),
              String(item._id),
              encrypted
            );

      if (!credentialsValid(next.authType, secret)) {
        fail(res, 400, "Required API credentials are missing.");
        return;
      }

      if (next.authType === "none") {
        encrypted = "";
      } else if (credentials !== undefined || authChanged) {
        encrypted = encryptProductIntegrationCredentials(
          String(item.organization),
          String(item._id),
          secret
        );
      }
    } catch {
      fail(res, 400, "Unable to secure API credentials.");
      return;
    }

    const connectionChanged =
      credentials !== undefined ||
      ["apiBaseUrl", "productEndpoint", "authType",
       "apiKeyHeader", "provider", "websiteUrl"].some(
        key => key in settings &&
          (settings as Record<string, unknown>)[key] !== item.get(key)
      );

    if (connectionChanged) {
      next.connectionStatus = "unverified";
      next.status = "inactive";
      next.syncEnabled = false;
      next.nextSyncAt = null;
      next.lastError = "";
    }

    if (
      (next.status === "active" || next.syncEnabled) &&
      next.connectionStatus !== "connected"
    ) {
      fail(res, 400, "Verify the API connection before activation.");
      return;
    }

    if (next.status !== "active") {
      next.syncEnabled = false;
    }

    const changes = {
      ...settings,
      currency: String(next.currency).toUpperCase(),
      credentialsEncrypted: encrypted,
      connectionStatus: next.connectionStatus,
      status: next.status,
      syncEnabled: next.syncEnabled,
      nextSyncAt: next.syncEnabled
        ? new Date(Date.now() + next.syncIntervalMinutes * 60000)
        : null,
      lastError: next.lastError,
    };

    try {
      const updated = await OrganizationIntegration.findOneAndUpdate(
        {
          _id: item._id,
          organization: item.organization,
          updatedAt: item.updatedAt,
          syncStatus: { $ne: "running" },
          $or: [
            { syncLeaseUntil: null },
            { syncLeaseUntil: { $lte: new Date() } },
          ],
        },
        { $set: changes },
        { new: true, runValidators: true }
      ).select("+credentialsEncrypted");

      if (!updated) {
        fail(res, 409, "Integration changed. Reload and try again.");
        return;
      }

      ok(res, publicIntegration(updated));
    } catch (error: any) {
      if (error?.code === 11000) {
        fail(res, 409, "Integration name already exists.");
        return;
      }
      throw error;
    }
  })
);

router.post(
  "/admin/:organizationId/:integrationId/test",
  wrap(async (req, res) => {
    const item = await findIntegration(req, res);
    if (!item) return;

    if (item.syncStatus === "running") {
      fail(res, 409, "Synchronization is already running.");
      return;
    }

    const now = new Date();
    const leaseToken = new mongoose.Types.ObjectId().toString();

    const leased = await OrganizationIntegration.findOneAndUpdate(
      {
        _id: item._id,
        organization: item.organization,
        updatedAt: item.updatedAt,
        syncStatus: { $ne: "running" },
        $or: [
          { syncLeaseUntil: null },
          { syncLeaseUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          syncLeaseToken: leaseToken,
          syncLeaseUntil: new Date(Date.now() + 60000),
        },
      },
      { new: true }
    );

    if (!leased) {
      fail(res, 409, "Integration is busy. Try again shortly.");
      return;
    }

    let connected = false;

    try {
      const credentials = decryptProductIntegrationCredentials(
        String(item.organization),
        String(item._id),
        item.credentialsEncrypted || ""
      );

      const result = await fetchProductApiJson(
        {
          apiBaseUrl: item.apiBaseUrl,
          productEndpoint: item.productEndpoint,
          authType: item.authType,
          apiKeyHeader: item.apiKeyHeader,
        },
        credentials
      );

      if (!result || typeof result !== "object") {
        throw new Error("Invalid API response.");
      }

      connected = true;
    } catch {
      connected = false;
    }

    const changes = connected
      ? {
          connectionStatus: "connected",
          lastError: "",
        }
      : {
          connectionStatus: "failed",
          status: "inactive",
          syncEnabled: false,
          nextSyncAt: null,
          lastError: "Unable to verify product API connection.",
        };

    const updated = await OrganizationIntegration.findOneAndUpdate(
      {
        _id: item._id,
        organization: item.organization,
        syncLeaseToken: leaseToken,
        updatedAt: leased.updatedAt,
      },
      {
        $set: {
          ...changes,
          syncLeaseToken: "",
          syncLeaseUntil: null,
        },
      },
      { new: true }
    ).select("+credentialsEncrypted");

    if (!updated) {
      await OrganizationIntegration.updateOne(
        {
          _id: item._id,
          organization: item.organization,
          syncLeaseToken: leaseToken,
        },
        {
          $set: {
            syncLeaseToken: "",
            syncLeaseUntil: null,
          },
        }
      );

      fail(res, 409, "Integration changed during verification.");
      return;
    }

    if (!connected) {
      fail(res, 400, "Unable to verify product API connection.");
      return;
    }

    ok(res, {
      connected: true,
      integration: publicIntegration(updated),
    });
  })
);

router.get(
  "/admin/:organizationId/:integrationId/sync-logs",
  wrap(async (req, res) => {
    const item = await findIntegration(req, res);
    if (!item) return;

    const logs = await IntegrationSyncLog.find({
      organization: item.organization,
      integration: item._id,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    ok(res, logs);
  })
);


router.post(
  "/admin/:organizationId/:integrationId/sync",
  wrap(async (req, res) => {
    const item = await findIntegration(req, res);
    if (!item) return;

    if (
      item.status !== "active" ||
      item.connectionStatus !== "connected"
    ) {
      fail(res, 400, "Verify and activate the integration first.");
      return;
    }

    try {
      const result = await syncMarketingProducts(
        String(item.organization),
        String(item._id),
        "manual"
      );

      ok(res, result);
    } catch {
      fail(res, 409, "Unable to start product synchronization.");
    }
  })
);

router.get(
  "/admin/:organizationId/:integrationId/products",
  wrap(async (req, res) => {
    const item = await findIntegration(req, res);
    if (!item) return;

    const page = Math.min(
      10000,
      Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1)
    );

    const limit = Math.min(
      100,
      Math.max(1, parseInt(String(req.query.limit || "25"), 10) || 25)
    );

    const filter: Record<string, unknown> = {
      organization: item.organization,
      integration: item._id,
    };

    const search = String(req.query.search || "").trim().slice(0, 100);

    if (search) {
      const escaped = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { sku: { $regex: escaped, $options: "i" } },
        { brand: { $regex: escaped, $options: "i" } },
      ];
    }

    const status = String(req.query.status || "");

    if (["active", "inactive", "archived"].includes(status)) {
      filter.status = status;
    }

    for (const field of [
      "brand", "category", "color", "fabric",
      "occasion", "season"
    ]) {
      const value = String(req.query[field] || "").trim().slice(0, 250);

      if (value) {
        filter[field] = value;
      }
    }

    const stock = String(req.query.stock || "");

    if (["in_stock", "out_of_stock", "unknown"].includes(stock)) {
      filter.stockStatus = stock;
    }

    const eligible = String(req.query.eligible || "");

    if (eligible === "yes") {
      filter.marketingEligible = true;
    } else if (eligible === "no") {
      filter.marketingEligible = { $ne: true };
    }

    const priceFilter: Record<string, number> = {};

    for (const [param, operator] of [
      ["minPrice", "$gte"],
      ["maxPrice", "$lte"],
    ]) {
      const raw = String(req.query[param] || "").trim();
      const value = Number(raw);

      if (raw && Number.isFinite(value) && value >= 0) {
        priceFilter[operator] = value;
      }
    }

    if (Object.keys(priceFilter).length) {
      filter.sellingPrice = priceFilter;
    }

    const rawDiscount = String(req.query.minDiscount || "").trim();
    const minDiscount = Number(rawDiscount);

    if (rawDiscount && Number.isFinite(minDiscount) &&
        minDiscount >= 0 && minDiscount <= 100) {
      filter.discountPercentage = { $gte: minDiscount };
    }

    const [items, total] = await Promise.all([
      MarketingProduct.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MarketingProduct.countDocuments(filter),
    ]);

    ok(res, {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  })
);

export default router;
