import { Types } from "mongoose";

import {
  EmailMarketingStrategy,
} from "../models/EmailMarketingStrategy.js";

import {
  generateMarketingCampaign,
  reconcileMarketingExecutions,
} from "./emailMarketingStrategyService.js";

let started = false;
let busy = false;

async function poll() {
  if (busy) return;
  busy = true;

  try {
    await reconcileMarketingExecutions();

    if (
      process.env.EMAIL_MARKETING_STRATEGY_WORKER_ENABLED !== "true"
    ) return;

    const due = await EmailMarketingStrategy.find({
      status: "active",
      triggerMode: "automatic",
      nextExecutionAt: {
        $lte: new Date(),
        $type: "date",
      },
    }).sort({nextExecutionAt: 1, _id: 1})
      .limit(5).lean();

    for (const strategy of due) {
      if (!strategy.nextExecutionAt) continue;

      try {
        await generateMarketingCampaign(
          new Types.ObjectId(String(strategy.organization)),
          strategy._id,
          new Types.ObjectId(String(
            strategy.updatedBy || strategy.createdBy
          )),
          "automatic",
          "",
          strategy.nextExecutionAt
        );
      } catch (error) {
        const message = error instanceof Error
          ? error.message.slice(0, 1000)
          : "Automatic campaign generation failed.";

        // Fail closed rather than repeatedly retrying a live campaign.
        await EmailMarketingStrategy.updateOne({
          _id: strategy._id,
          organization: strategy.organization,
          status: "active",
          updatedAt: strategy.updatedAt,
          nextExecutionAt: strategy.nextExecutionAt,
        }, {
          $set: {
            status: "paused",
            nextExecutionAt: null,
            lastError: message,
          },
        });

        console.error(
          "[EMAIL MARKETING] Strategy execution blocked."
        );
      }
    }
  } catch {
    console.error("[EMAIL MARKETING] Worker operation failed.");
  } finally {
    busy = false;
  }
}

export function startEmailMarketingStrategyWorker() {
  if (started) return;
  started = true;

  void poll();

  const timer = setInterval(() => void poll(), 15000);
  timer.unref();

  console.log(
    "[EMAIL MARKETING] Worker registered. Automatic execution:",
    process.env.EMAIL_MARKETING_STRATEGY_WORKER_ENABLED === "true"
  );
}
