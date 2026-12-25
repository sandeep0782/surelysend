import {
  processVoiceCampaignTelephone,
} from "./voiceCampaignTelephoneService.js";

import { Types } from "mongoose";
import type { VoiceExecutionMode } from "./voiceCampaignLeaseService.js";
import {
  processVoiceCampaignLive,
  reconcileLiveVoiceCampaignRuns,
} from "./voiceCampaignLiveService.js";
import VoiceCampaign from "../models/VoiceCampaign.js";

import {
  queueVoiceCampaignExecution,
  VoiceCampaignExecutionError,
} from "./voiceCampaignExecutionService.js";

import VoiceCampaignRun from "../models/VoiceCampaignRun.js";

import {
  recoverExpiredVoiceRuns,
} from "./voiceCampaignRecoveryService.js";

import {
  processVoiceCampaignDryRun,
} from "./voiceCampaignDryRunService.js";

const POLL_INTERVAL_MS = 5000;

function enabledExecutionModes() {
  const modes: VoiceExecutionMode[] = ["dry_run"];

  if (process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED === "true") {
    modes.push("telephone_simulation");

    if (process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED === "true") {
      modes.push("telephone_live");
    }
  }

  return modes;
}

let workerStarted = false;


async function processScheduledVoiceCampaigns(): Promise<void> {
  const now = new Date();

  const istTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);

  const campaigns = await VoiceCampaign.find({
    status: "scheduled",
    executionMode: { $in: enabledExecutionModes() },
    scheduledAt: {
      $ne: null,
      $lte: now,
    },
    callingWindowStart: { $lte: istTime },
    callingWindowEnd: { $gt: istTime },
  })
    .sort({ scheduledAt: 1, _id: 1 })
    .limit(20)
    .select("_id organization updatedBy updatedAt executionMode")
    .lean();

  for (const campaign of campaigns) {
    try {
      const result = await queueVoiceCampaignExecution({
        organization: new Types.ObjectId(
          campaign.organization.toString(),
        ),
        campaignId: campaign._id.toString(),
        actorId: campaign.updatedBy.toString(),
        action: "scheduled",
        mode: campaign.executionMode === "telephone_live"
          ? "telephone_live"
          : campaign.executionMode === "telephone_simulation"
            ? "telephone_simulation"
            : "dry_run",
      });

      console.log("[VOICE CAMPAIGN SCHEDULER] Queued", {
        campaignId: campaign._id.toString(),
        runNumber: result.runNumber,
        totalRecipients: result.totalRecipients,
        mode: result.mode,
      });
    } catch (error) {
      if (error instanceof VoiceCampaignExecutionError) {
        if ([400, 403].includes(error.statusCode)) {
          await VoiceCampaign.updateOne(
            {
              _id: campaign._id,
              organization: campaign.organization,
              status: "scheduled",
              updatedAt: campaign.updatedAt,
            },
            {
              $set: {
                status: "failed",
                completedAt: new Date(),
              },
            },
          );
        }

        if (error.statusCode === 409) continue;
      }

      console.error("[VOICE CAMPAIGN SCHEDULER] Failed", {
        campaignId: campaign._id.toString(),
        error: error instanceof Error
          ? error.message
          : "Unknown error",
      });
    }
  }
}

async function pollVoiceCampaignQueue(): Promise<void> {
  if (!workerStarted) return;

  try {
    await reconcileLiveVoiceCampaignRuns();
    await recoverExpiredVoiceRuns();

    await processScheduledVoiceCampaigns();

    const run = await VoiceCampaignRun.findOne({
      mode: { $in: enabledExecutionModes() },
      status: "queued",
      $or: [
        { nextExecutionAt: null },
        { nextExecutionAt: { $lte: new Date() } },
      ],
    })
      .sort({ createdAt: 1, _id: 1 })
      .select("_id organization mode")
      .lean();

    if (run) {
      console.log("[VOICE CAMPAIGN WORKER] Processing", {
        runId: run._id.toString(),
      });

      if (run.mode === "telephone_simulation") {
        if (
          process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED === "true"
        ) {
          await processVoiceCampaignTelephone(
            run._id.toString(),
            run.organization.toString(),
          );
        }
      } else if (run.mode === "telephone_live") {
        await processVoiceCampaignLive(
          String(run._id),
          String(run.organization),
        );
      } else if (run.mode === "dry_run") {
        await processVoiceCampaignDryRun(
          run._id.toString(),
          run.organization.toString(),
        );
      }
    }
  } catch (error) {
    console.error("[VOICE CAMPAIGN WORKER] Processing error", {
      error: error instanceof Error
        ? error.name
        : "Unknown error",
    });
  } finally {
    if (workerStarted) {
      setTimeout(() => {
        void pollVoiceCampaignQueue();
      }, POLL_INTERVAL_MS);
    }
  }
}

export function startVoiceCampaignWorker(): void {
  if (workerStarted) return;

  workerStarted = true;

  console.log("[VOICE CAMPAIGN WORKER] Started", {
    modes: enabledExecutionModes(),
    liveCallingEnabled:
      enabledExecutionModes().includes("telephone_live"),
    pollInterval: POLL_INTERVAL_MS,
  });

  void pollVoiceCampaignQueue();
}
