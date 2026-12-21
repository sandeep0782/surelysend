import CampaignRun from "../models/CampaignRun";
import Campaign from "../models/Campaign";
import { processQrCampaignDryRun } from "./qrCampaignDryRunService";
import { processQrCampaignLive } from "./qrCampaignLiveService";
import { processCampaignRun } from "./campaignSendingService";

const POLL_INTERVAL_MS = 5000;

let workerStarted = false;

async function pollCampaignQueue(): Promise<void> {
  if (!workerStarted) return;

  try {
    // Exclude QR campaigns at database-query level.
    // Preserve the existing Cloud API dry-run/live selection.
    const cloudCampaignIds = await Campaign.distinct("_id", {
      senderType: { $in: ["cloud-api", null] },
    });

    const run =
      process.env.CAMPAIGN_DRY_RUN === "false"
        ? await CampaignRun.findOne({
            campaign: { $in: cloudCampaignIds },
            status: "queued",
            mode: "live",
          })
            .sort({ createdAt: 1 })
            .select("_id")
            .lean()
        : await CampaignRun.findOne({
            campaign: { $in: cloudCampaignIds },
            status: "queued",
            mode: { $ne: "live" },
          })
            .sort({ createdAt: 1 })
            .select("_id")
            .lean();

    // QR scheduler is explicitly opt-in and dry-run only.
    if (process.env.QR_CAMPAIGN_SCHEDULER_ENABLED === "true") {
      const qrCampaignIds = await Campaign.distinct("_id", {
        senderType: "qr-session",
      });

      const qrRuns = await CampaignRun.find({
        campaign: { $in: qrCampaignIds },
        mode: { $in: ["dry_run", "live"] },
        status: { $in: ["queued", "running"] },
        $or: [
          { nextSendAt: null },
          { nextSendAt: { $exists: false } },
          { nextSendAt: { $lte: new Date() } },
        ],
      })
        .sort({ nextSendAt: 1, createdAt: 1 })
        .limit(10)
        .select("_id mode")
        .lean();

      for (const qrRun of qrRuns) {
        console.log("[QR WORKER DEBUG] Selected run", {
          runId: qrRun._id.toString(),
          mode: qrRun.mode,
          liveEnabled: process.env.QR_CAMPAIGN_LIVE_ENABLED,
        });
        try {
          if (qrRun.mode === "live") {
            if (process.env.QR_CAMPAIGN_LIVE_ENABLED === "true") {
              await processQrCampaignLive(qrRun._id.toString());
            }
          } else {
            await processQrCampaignDryRun(qrRun._id.toString());
          }
        } catch (error) {
          console.error("[QR CAMPAIGN WORKER ERROR]", {
            runId: qrRun._id.toString(),
            error,
          });
        }
      }
    }

    if (run) {
      console.log("[CAMPAIGN WORKER] Processing queued run:", {
        runId: run._id.toString(),
      });

      try {
        await processCampaignRun(run._id.toString());
      } catch (error) {
        console.error("[CAMPAIGN WORKER ERROR]", {
          runId: run._id.toString(),
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  } catch (error) {
    console.error("[CAMPAIGN QUEUE POLLING ERROR]", error);
  }

  setTimeout(() => {
    void pollCampaignQueue();
  }, POLL_INTERVAL_MS);
}

export function startCampaignWorker(): void {
  if (workerStarted) return;

  workerStarted = true;

  console.log("[CAMPAIGN WORKER] Started", {
    dryRun: process.env.CAMPAIGN_DRY_RUN !== "false",
    pollInterval: POLL_INTERVAL_MS,
  });

  void pollCampaignQueue();
}
