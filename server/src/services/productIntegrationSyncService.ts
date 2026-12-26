import { randomUUID } from "node:crypto";

import { Organization } from "../models/Organization.js";
import { OrganizationIntegration } from "../models/OrganizationIntegration.js";
import { MarketingProduct } from "../models/MarketingProduct.js";
import { IntegrationSyncLog } from "../models/IntegrationSyncLog.js";

import {
  decryptProductIntegrationCredentials,
} from "./productIntegrationCredentialService.js";

import {
  fetchProductApiJson,
} from "./productIntegrationHttpService.js";

import {
  normalizeMarketingProduct,
  extractProductRecords,
} from "./productIntegrationMappingService.js";

const PAGE_SIZE = 100;
const MAX_PAGES = 100;
const LEASE_MS = 120000;

export async function syncMarketingProducts(
  organizationId: string,
  integrationId: string,
  triggeredBy: "manual" | "scheduled" = "manual"
) {
  const organization = await Organization.exists({
    _id: organizationId,
    status: "active",
  });

  if (!organization) {
    throw new Error("Active organization not found.");
  }

  const syncId = randomUUID();
  const startedAt = new Date();

  const scope = {
    _id: integrationId,
    organization: organizationId,
  };

  const integration =
    await OrganizationIntegration.findOneAndUpdate(
      {
        ...scope,
        status: "active",
        connectionStatus: "connected",
        ...(triggeredBy === "scheduled"
          ? {
              syncEnabled: true,
              nextSyncAt: { $lte: startedAt },
            }
          : {}),
        $or: [
          { syncLeaseUntil: null },
          { syncLeaseUntil: { $lte: startedAt } },
        ],
      },
      {
        $set: {
          syncStatus: "running",
          syncLeaseToken: syncId,
          syncLeaseUntil: new Date(Date.now() + LEASE_MS),
          lastError: "",
        },
      },
      { new: true }
    ).select("+credentialsEncrypted");

  if (!integration) {
    throw new Error(
      "Integration is unavailable, inactive or already busy."
    );
  }

  const counts = {
    totalFetched: 0,
    createdCount: 0,
    updatedCount: 0,
    skippedCount: 0,
    failedCount: 0,
    archivedCount: 0,
  };

  let status: "completed" | "partial" | "failed" = "completed";
  let errorMessage = "";
  let log: any = null;

  const seen = new Set<string>();

  async function renewLease() {
    const result = await OrganizationIntegration.updateOne(
      {
        ...scope,
        status: "active",
        syncLeaseToken: syncId,
        syncLeaseUntil: { $gt: new Date() },
      },
      {
        $set: {
          syncLeaseUntil: new Date(Date.now() + LEASE_MS),
        },
      }
    );

    if (!result.matchedCount) {
      throw new Error("Synchronization lease was lost.");
    }
  }

  try {
    log = await IntegrationSyncLog.create({
      organization: organizationId,
      integration: integrationId,
      syncId,
      syncType: "full",
      triggeredBy,
      status: "running",
      startedAt,
    });

    const credentials = decryptProductIntegrationCredentials(
      organizationId,
      integrationId,
      integration.credentialsEncrypted || ""
    );

    const connection = {
      apiBaseUrl: integration.apiBaseUrl,
      productEndpoint: integration.productEndpoint,
      authType: integration.authType,
      apiKeyHeader: integration.apiKeyHeader,
    };

    const fieldMapping = integration.fieldMapping instanceof Map
      ? Object.fromEntries(integration.fieldMapping)
      : integration.fieldMapping || {};

    const paginationMode =
      fieldMapping["config_pagination"] || "none";

    const recordsPath = fieldMapping["config_recordsPath"];

    if (!["none", "page"].includes(paginationMode)) {
      throw new Error("Unsupported product pagination mode.");
    }

    const maxPages = paginationMode === "page"
      ? MAX_PAGES
      : 1;

    let finished = false;

    for (let page = 1; page <= maxPages; page++) {
      await renewLease();

      const query: Record<string, string | number> =
        paginationMode === "page"
          ? {
              [fieldMapping["config_pageParam"] || "page"]: page,
              [fieldMapping["config_limitParam"] || "limit"]: PAGE_SIZE,
            }
          : {};

      const payload = await fetchProductApiJson(
        connection,
        credentials,
        query
      );

      await renewLease();

      const records = extractProductRecords(
        payload,
        recordsPath
      );

      if (records.length > 10000) {
        throw new Error("Product response contains too many records.");
      }

      counts.totalFetched += records.length;

      if (!records.length) {
        finished = true;
        break;
      }

      let newRecords = 0;

      for (const record of records) {
        let product;

        try {
          product = normalizeMarketingProduct(record, {
            websiteUrl: integration.websiteUrl,
            currency: integration.currency,
            fieldMapping,
          });
        } catch {
          counts.failedCount++;
          continue;
        }

        if (seen.has(product.externalProductId)) {
          counts.skippedCount++;
          continue;
        }

        seen.add(product.externalProductId);
        newRecords++;

        if (newRecords % 25 === 1) {
          await renewLease();
        }

        const {
          externalProductId,
          ...productData
        } = product;

        const productScope = {
          organization: organizationId,
          integration: integrationId,
          externalProductId,
        };

        try {
          const result = await MarketingProduct.updateOne(
            productScope,
            {
              $set: {
                ...productData,
                lastSyncedAt: new Date(),
                lastSeenSyncId: syncId,
              },
              $setOnInsert: productScope,
            },
            {
              upsert: true,
              runValidators: true,
              setDefaultsOnInsert: true,
            }
          );

          if (result.upsertedCount > 0) {
            counts.createdCount++;
          } else {
            counts.updatedCount++;
          }
        } catch {
          counts.failedCount++;
        }
      }

      if (paginationMode === "none") {
        finished = true;
        break;
      }

      if (newRecords === 0) {
        status = "partial";
        errorMessage =
          "Pagination returned repeated or invalid product records.";
        break;
      }
    }

    if (!finished && status === "completed") {
      status = "partial";
      errorMessage = "Maximum synchronization page limit reached.";
    }

    if (counts.failedCount > 0 && status === "completed") {
      status = "partial";
      errorMessage = "Some product records could not be imported.";
    }

    // Never archive missing products during initial integration.
    // Full catalog completeness must first be verified.
  } catch {
    status =
      counts.createdCount + counts.updatedCount > 0
        ? "partial"
        : "failed";

    errorMessage =
      "Product synchronization did not complete successfully.";
  }

  const completedAt = new Date();

  try {
    if (log) {
      await IntegrationSyncLog.updateOne(
        {
          _id: log._id,
          organization: organizationId,
          integration: integrationId,
          syncId,
        },
        {
          $set: {
            ...counts,
            status,
            errorMessage,
            completedAt,
          },
        }
      );
    }
  } finally {
    await OrganizationIntegration.updateOne(
      {
        ...scope,
        syncLeaseToken: syncId,
      },
      {
        $set: {
          syncStatus: status === "completed"
            ? "completed"
            : "failed",
          ...(status === "completed"
            ? { lastSyncedAt: completedAt }
            : {}),
          lastError: errorMessage,
          nextSyncAt: integration.syncEnabled
            ? new Date(
                Date.now() +
                integration.syncIntervalMinutes * 60000
              )
            : null,
          syncLeaseToken: "",
          syncLeaseUntil: null,
        },
      }
    );
  }

  return {
    syncId,
    status,
    ...counts,
    errorMessage,
    startedAt,
    completedAt,
  };
}
