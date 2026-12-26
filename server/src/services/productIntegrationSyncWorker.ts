import { Organization } from "../models/Organization.js";
import { OrganizationIntegration } from "../models/OrganizationIntegration.js";
import { IntegrationSyncLog } from "../models/IntegrationSyncLog.js";

import {
  syncMarketingProducts,
} from "./productIntegrationSyncService.js";

import {
  productIntegrationEncryptionAvailable,
} from "./productIntegrationCredentialService.js";

const POLL_INTERVAL_MS = 30000;

let started = false;
let busy = false;

async function recoverExpiredJobs() {
  const now = new Date();

  const expired = await OrganizationIntegration.find({
    syncStatus: "running",
    syncLeaseUntil: { $lte: now },
  })
    .select("+syncLeaseToken")
    .limit(20)
    .lean();

  for (const item of expired) {
    const result = await OrganizationIntegration.updateOne(
      {
        _id: item._id,
        organization: item.organization,
        syncStatus: "running",
        syncLeaseToken: item.syncLeaseToken,
        syncLeaseUntil: { $lte: now },
      },
      {
        $set: {
          syncStatus: "failed",
          lastError: "Previous synchronization was interrupted.",
          syncLeaseToken: "",
          syncLeaseUntil: null,
          nextSyncAt: item.syncEnabled
            ? new Date(
                Date.now() +
                item.syncIntervalMinutes * 60000
              )
            : null,
        },
      }
    );

    if (result.modifiedCount && item.syncLeaseToken) {
      await IntegrationSyncLog.updateOne(
        {
          organization: item.organization,
          integration: item._id,
          syncId: item.syncLeaseToken,
          status: "running",
        },
        {
          $set: {
            status: "failed",
            errorMessage: "Synchronization was interrupted.",
            completedAt: now,
          },
        }
      );
    }
  }
}

async function processNextIntegration() {
  if (busy) return;

  busy = true;

  try {
    await recoverExpiredJobs();

    const now = new Date();

    const candidates = await OrganizationIntegration.find({
      status: "active",
      connectionStatus: "connected",
      syncEnabled: true,
      nextSyncAt: { $lte: now },
      $or: [
        { syncLeaseUntil: null },
        { syncLeaseUntil: { $lte: now } },
      ],
    })
      .sort({ nextSyncAt: 1 })
      .limit(20)
      .lean();

    for (const item of candidates) {
      const active = await Organization.exists({
        _id: item.organization,
        status: "active",
      });

      if (!active) continue;

      try {
        const result = await syncMarketingProducts(
          String(item.organization),
          String(item._id),
          "scheduled"
        );

        console.info("[PRODUCT SYNC]", {
          integrationId: String(item._id),
          status: result.status,
          fetched: result.totalFetched,
          created: result.createdCount,
          updated: result.updatedCount,
          failed: result.failedCount,
        });
      } catch {
        console.warn(
          "[PRODUCT SYNC] Scheduled integration unavailable."
        );
      }

      // Process only one integration per polling cycle.
      break;
    }
  } catch {
    console.error("[PRODUCT SYNC] Worker cycle failed.");
  } finally {
    busy = false;
  }
}

export function startProductIntegrationSyncWorker() {
  if (started) return;

  if (
    process.env.PRODUCT_INTEGRATION_SYNC_WORKER_ENABLED !== "true"
  ) {
    console.info("[PRODUCT SYNC] Worker disabled.");
    return;
  }

  if (!productIntegrationEncryptionAvailable()) {
    console.warn(
      "[PRODUCT SYNC] Worker disabled: encryption unavailable."
    );
    return;
  }

  started = true;

  console.info("[PRODUCT SYNC] Worker started.", {
    pollInterval: POLL_INTERVAL_MS,
  });

  setInterval(() => {
    void processNextIntegration();
  }, POLL_INTERVAL_MS);

  void processNextIntegration();
}
