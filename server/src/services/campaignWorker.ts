import CampaignRun from "../models/CampaignRun";
import { processCampaignRun } from "./campaignSendingService";

const POLL_INTERVAL_MS = 5000;

let workerStarted = false;

async function pollCampaignQueue(): Promise<void> {
  if (!workerStarted) return;

  try {
    // Select only the run mode explicitly permitted by the environment.
    // Pick only runs permitted by the current safety mode.
    const run =
      process.env.CAMPAIGN_DRY_RUN === "false"
        ? await CampaignRun.findOne({
            status: "queued",
            mode: "live",
          })
            .sort({ createdAt: 1 })
            .select("_id")
            .lean()
        : await CampaignRun.findOne({
            status: "queued",
            mode: { $ne: "live" },
          })
            .sort({ createdAt: 1 })
            .select("_id")
            .lean();

    if (run) {
      console.log("[CAMPAIGN WORKER] Processing queued run:", {
        runId: run._id.toString(),
      });

      try {
        await processCampaignRun(run._id.toString());
      } catch (error) {
        console.error("[CAMPAIGN WORKER ERROR]", {
          runId: run._id.toString(),
          error:
            error instanceof Error
              ? error.message
              : String(error),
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
