import { randomUUID } from "node:crypto";

import {
  CommunicationPreferenceJob,
} from "../models/CommunicationPreferenceJob.js";

import {
  processCommunicationOptOutReply,
} from "./communicationPreferenceService.js";

const POLL_INTERVAL_MS = 30000;
const LOCK_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const LOCK_RENEWAL_MS = 30000;
const BATCH_SIZE = 50;

let started = false;
let busy = false;

export async function recoverCommunicationPreferences(
  targetJobId?: string
) {
  if (!targetJobId && busy) return;

  if (!targetJobId) busy = true;

  try {
    const exhausted = await CommunicationPreferenceJob.updateMany(
      {
        attempts: { $gte: MAX_ATTEMPTS },
        $or: [
          { status: { $in: ["pending", "failed"] } },
          {
            status: "processing",
            lockedAt: {
              $lte: new Date(Date.now() - LOCK_TIMEOUT_MS),
            },
          },
        ],
      },
      {
        $set: {
          status: "review",
          lockedAt: null,
          lockToken: "",
          lastError: "Maximum recovery attempts reached.",
        },
      }
    );

    if (exhausted.modifiedCount > 0) {
      console.warn("[PREFERENCE RECOVERY] Manual review required.", {
        count: exhausted.modifiedCount,
      });
    }

    for (
      let i = 0;
      i < (targetJobId ? 1 : BATCH_SIZE);
      i++
    ) {
      const now = new Date();
      const lockToken = randomUUID();

      const job = await CommunicationPreferenceJob.findOneAndUpdate(
        {
          ...(targetJobId ? { _id: targetJobId } : {}),
          attempts: { $lt: MAX_ATTEMPTS },
          $or: [
            {
              status: { $in: ["pending", "failed"] },
              nextAttemptAt: { $lte: now },
            },
            {
              status: "processing",
              lockedAt: {
                $lte: new Date(
                  Date.now() - LOCK_TIMEOUT_MS
                ),
              },
            },
          ],
        },
        {
          $set: {
            status: "processing",
            lockedAt: now,
            lockToken,
          },
          $inc: { attempts: 1 },
        },
        {
          sort: { createdAt: 1 },
          returnDocument: "after",
        }
      );

      if (!job) break;

      const ownership = {
        _id: job._id,
        status: "processing",
        lockToken,
      };

      let renewing = false;
      let lockLost = false;

      const heartbeat = setInterval(() => {
        if (renewing || lockLost) return;

        renewing = true;

        void CommunicationPreferenceJob.updateOne(
          ownership,
          { $set: { lockedAt: new Date() } }
        ).then(result => {
          if (result.matchedCount === 0) {
            lockLost = true;
          }
        }).catch(() => {
          console.warn("[PREFERENCE RECOVERY] Lock renewal failed.");
        }).finally(() => {
          renewing = false;
        });
      }, LOCK_RENEWAL_MS);

      heartbeat.unref();

      try {
        const result = await processCommunicationOptOutReply({
          organizationId: String(job.organization),
          channel: job.channel,
          address: job.address,
          messageId: job.messageId,
          reply: job.reply,
        });

        if (lockLost) {
          throw new Error("PREFERENCE_JOB_LOCK_LOST");
        }

        const requiresReview =
          result.action === "review" ||
          (
            result.action === "duplicate" &&
            result.event?.status === "review"
          );

        await CommunicationPreferenceJob.updateOne(
          ownership,
          {
            $set: {
              status: requiresReview
                ? "review"
                : "completed",
              completedAt: new Date(),
              lockedAt: null,
              lockToken: "",
              lastError: "",
            },
            ...(requiresReview
              ? {}
              : { $unset: { reply: 1 } }),
          }
        );

      } catch (error) {
        const exhausted = job.attempts >= MAX_ATTEMPTS;

        const delay = Math.min(
          30 * 60 * 1000,
          POLL_INTERVAL_MS *
            Math.pow(2, job.attempts - 1)
        );

        await CommunicationPreferenceJob.updateOne(
          ownership,
          {
            $set: {
              status: exhausted ? "review" : "failed",
              nextAttemptAt: new Date(Date.now() + delay),
              lockedAt: null,
              lockToken: "",
              lastError: (
                error instanceof Error
                  ? error.message
                  : String(error)
              ).slice(0, 500),
            },
          }
        );

        console.error(
          "[PREFERENCE RECOVERY] Processing failed.",
          {
            jobId: String(job._id),
            attempts: job.attempts,
            exhausted,
          }
        );
      } finally {
        clearInterval(heartbeat);
      }
    }
  } catch {
    console.error("[PREFERENCE RECOVERY] Worker failed.");
  } finally {
    if (!targetJobId) busy = false;
  }
}

export function startCommunicationPreferenceRecoveryWorker() {
  if (
    started ||
    process.env.COMMUNICATION_PREFERENCE_RECOVERY_ENABLED
      === "false"
  ) return;

  started = true;

  setInterval(() => {
    void recoverCommunicationPreferences();
  }, POLL_INTERVAL_MS).unref();

  void recoverCommunicationPreferences();

  console.log("[PREFERENCE RECOVERY] Worker started.");
}
