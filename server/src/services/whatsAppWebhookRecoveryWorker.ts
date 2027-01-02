import WhatsAppWebhookEvent from "../models/WhatsAppWebhookEvent.js";

import {
  processStoredEvent,
} from "../controllers/whatsAppWebhookController.js";

const POLL_INTERVAL_MS = 30000;
const MAX_ATTEMPTS = 10;
const BATCH_SIZE = 50;

let started = false;
let busy = false;

async function recoverWebhookEvents() {
  if (busy) return;

  busy = true;

  try {

    const exhausted = await WhatsAppWebhookEvent.countDocuments({
      processed: false,
      processingAttempts: { $gte: MAX_ATTEMPTS },
      $or: [
        { processingStatus: { $in: ["pending", "failed"] } },
        {
          processingStatus: "processing",
          processingLockedAt: {
            $lte: new Date(Date.now() - 5 * 60 * 1000),
          },
        },
        {
          processingStatus: "processing",
          processingLockedAt: null,
          updatedAt: {
            $lte: new Date(Date.now() - 5 * 60 * 1000),
          },
        },
      ],
    });

    if (exhausted > 0) {
      console.error("[WHATSAPP WEBHOOK RECOVERY] Manual review required", {
        exhaustedEvents: exhausted,
        maxAttempts: MAX_ATTEMPTS,
      });
    }

    const events = await WhatsAppWebhookEvent.find({
      processed: false,
      $and: [
        {
          $or: [
            { processingAttempts: { $lt: MAX_ATTEMPTS } },
            { processingAttempts: { $exists: false } },
          ],
        },
        {
          $or: [
            {
              processingStatus: { $in: ["pending", "failed"] },
              updatedAt: {
                $lte: new Date(Date.now() - POLL_INTERVAL_MS),
              },
            },
            {
              processingStatus: { $exists: false },
              updatedAt: {
                $lte: new Date(Date.now() - POLL_INTERVAL_MS),
              },
            },
            {
              processingStatus: "processing",
              processingLockedAt: {
                $lte: new Date(Date.now() - 5 * 60 * 1000),
              },
            },
            {
              processingStatus: "processing",
              processingLockedAt: null,
              updatedAt: {
                $lte: new Date(Date.now() - 5 * 60 * 1000),
              },
            },
          ],
        },
      ],
    })
      .sort({ createdAt: 1 })
      .limit(BATCH_SIZE)
      .select("_id")
      .lean();

    let recovered = 0;
    let failed = 0;

    for (const event of events) {
      try {
        if (await processStoredEvent(String(event._id))) {
          recovered++;
        }
      } catch {
        failed++;

        console.warn("[WHATSAPP WEBHOOK RECOVERY] Retry failed", {
          eventId: String(event._id),
        });
      }
    }

    if (events.length) {
      console.info("[WHATSAPP WEBHOOK RECOVERY]", {
        candidates: events.length,
        recovered,
        failed,
      });
    }
  } catch (error) {
    console.error("[WHATSAPP WEBHOOK RECOVERY] Cycle failed", error);
  } finally {
    busy = false;
  }
}

export function startWhatsAppWebhookRecoveryWorker() {
  if (started) return;

  if (
    process.env.WHATSAPP_WEBHOOK_RECOVERY_ENABLED === "false"
  ) {
    console.info("[WHATSAPP WEBHOOK RECOVERY] Disabled");
    return;
  }

  started = true;

  console.info("[WHATSAPP WEBHOOK RECOVERY] Worker started", {
    pollInterval: POLL_INTERVAL_MS,
    maxAttempts: MAX_ATTEMPTS,
    batchSize: BATCH_SIZE,
  });

  setInterval(() => {
    void recoverWebhookEvents();
  }, POLL_INTERVAL_MS);

  void recoverWebhookEvents();
}
