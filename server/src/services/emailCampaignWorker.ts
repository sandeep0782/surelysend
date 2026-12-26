
import { Types } from "mongoose";

import { EmailCampaign } from "../models/EmailCampaignModels.js";

import {
  runDryEmailCampaign,
  EmailCampaignExecutionError,
} from "./emailCampaignExecutionService.js";

let started = false;
let busy = false;

async function poll() {
  if (busy) return;
  busy = true;

  try {
    const campaigns = await EmailCampaign.find({
      status: "scheduled",
      executionMode: "dry_run",
      scheduledAt: { $lte: new Date(), $type: "date" },
      scheduledRequestId: { $gt: "" },
    })
      .select("_id organization createdBy updatedBy scheduledRequestId")
      .sort({ scheduledAt: 1, _id: 1 })
      .limit(5)
      .lean();

    for (const campaign of campaigns) {
      try {
        await runDryEmailCampaign(
          new Types.ObjectId(String(campaign.organization)),
          new Types.ObjectId(String(campaign._id)),
          new Types.ObjectId(String(campaign.updatedBy || campaign.createdBy)),
          campaign.scheduledRequestId,
          true
        );
      } catch (error) {
        if (
          error instanceof EmailCampaignExecutionError &&
          error.status === 409
        ) continue;

        const message = error instanceof EmailCampaignExecutionError
          ? error.message
          : "Scheduled dry run failed. Please retrigger the campaign.";

        await EmailCampaign.updateOne(
          {
            _id: campaign._id,
            organization: campaign.organization,
            status: "scheduled",
            scheduledRequestId: campaign.scheduledRequestId,
          },
          {
            $set: {
              status: "failed",
              scheduleError: message.slice(0, 500),
              scheduledRequestId: "",
            },
          }
        );

        console.error("[EMAIL CAMPAIGN] Scheduled execution failed.");
      }
    }
  } catch {
    console.error("[EMAIL CAMPAIGN] Worker poll failed.");
  } finally {
    busy = false;
  }
}

export function startEmailCampaignWorker() {
  if (
    started ||
    process.env.EMAIL_CAMPAIGN_WORKER_ENABLED === "false"
  ) return;

  started = true;

  void poll();

  const timer = setInterval(() => {
    void poll();
  }, 5000);

  timer.unref();

  console.log("[EMAIL CAMPAIGN] Dry-run scheduling worker started.");
}
