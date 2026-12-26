import mongoose, { Types } from "mongoose";

import { Organization } from "../models/Organization.js";
import { MarketingProductCollection } from "../models/MarketingProductCollection.js";

import {
  EmailMarketingStrategy,
  EmailMarketingStrategyExecution,
} from "../models/EmailMarketingStrategy.js";

import {
  EmailCampaign,
  EmailCampaignRecipient,
  EmailCampaignRun,
  EmailAudienceContact,
  EmailSuppression,
  EmailTemplate,
  EmailSender,
} from "../models/EmailCampaignModels.js";

import {
  calculateNextMarketingExecution,
  marketingExecutionKey,
} from "./emailMarketingScheduleService.js";

import {
  EmailCampaignExecutionError,
} from "./emailCampaignExecutionService.js";

import {
  requireLiveEmailConfiguration,
} from "./emailLiveConfiguration.js";

import {
  renderCatalogEmail,
} from "./emailCatalogRenderService.js";

import {
  validateEmailVariables,
} from "./emailTemplateRenderService.js";

export async function generateMarketingCampaign(
  organization: Types.ObjectId,
  strategyId: Types.ObjectId,
  actor: Types.ObjectId,
  triggeredBy: "manual" | "automatic",
  requestId: string,
  scheduledFor?: Date,
  confirmLive = false
) {
  if (
    triggeredBy === "automatic" &&
    process.env.EMAIL_MARKETING_STRATEGY_WORKER_ENABLED !== "true"
  ) {
    throw new EmailCampaignExecutionError(
      403, "Automatic marketing execution is disabled."
    );
  }

  if (
    triggeredBy === "automatic" &&
    !scheduledFor
  ) {
    throw new EmailCampaignExecutionError(
      400, "Scheduled execution date is required."
    );
  }

  const executionKey = triggeredBy === "automatic"
    ? marketingExecutionKey(scheduledFor!)
    : "manual:" + requestId;

  return mongoose.connection.transaction(async session => {
    const previous =
      await EmailMarketingStrategyExecution.findOne({
        organization,
        strategy: strategyId,
        executionKey,
      }).session(session).lean();

    if (previous) return previous;

    if (!await Organization.exists({
      _id: organization,
      status: "active",
    }).session(session)) {
      throw new EmailCampaignExecutionError(
        403, "Organization is unavailable."
      );
    }

    const strategy =
      await EmailMarketingStrategy.findOne({
        _id: strategyId,
        organization,
        status: "active",
      }).session(session).lean();

    if (!strategy) {
      throw new EmailCampaignExecutionError(
        409, "Marketing strategy is not active."
      );
    }

    const now = new Date();

    if (
      strategy.endAt &&
      strategy.endAt < now
    ) {
      throw new EmailCampaignExecutionError(
        409, "Marketing strategy has expired."
      );
    }

    if (triggeredBy === "automatic") {
      if (
        strategy.triggerMode !== "automatic" ||
        !strategy.nextExecutionAt ||
        strategy.nextExecutionAt.getTime() !==
          scheduledFor!.getTime() ||
        scheduledFor! > now
      ) {
        throw new EmailCampaignExecutionError(
          409, "Strategy schedule has changed."
        );
      }
    }

    if (strategy.executionMode === "live") {
      if (triggeredBy === "manual" && !confirmLive) {
        throw new EmailCampaignExecutionError(
          400, "Confirm live marketing execution."
        );
      }

      await requireLiveEmailConfiguration(
        organization,
        strategy.sender,
        session
      );
    }

    // Serialize executions against strategy edits and pauses.
    const locked = await EmailMarketingStrategy.updateOne({
      _id: strategyId,
      organization,
      status: "active",
      updatedAt: strategy.updatedAt,
    }, {
      $inc: {executionCount: 1},
    }, {session});

    if (locked.modifiedCount !== 1) {
      throw new EmailCampaignExecutionError(
        409, "Strategy changed during execution."
      );
    }

    // Prevent overlapping campaigns from the same strategy.
    const recentExecutions =
      await EmailMarketingStrategyExecution.find({
        organization,
        strategy: strategyId,
        status: {$in: ["pending", "processing", "queued"]},
        campaign: {$ne: null},
      }).select("campaign").session(session).lean();

    const previousCampaignIds =
      recentExecutions.map(item => item.campaign);

    if (
      previousCampaignIds.length &&
      await EmailCampaign.exists({
        organization,
        _id: {$in: previousCampaignIds},
        status: {$in: ["scheduled", "running", "paused"]},
      }).session(session)
    ) {
      throw new EmailCampaignExecutionError(
        409, "A previous strategy campaign is still active."
      );
    }

    const collection =
      await MarketingProductCollection.findOne({
        _id: strategy.collection,
        organization,
        status: "active",
      }).session(session).lean();

    const template = await EmailTemplate.findOne({
      _id: strategy.template,
      organization,
      isActive: true,
    }).session(session).lean();

    const sender = await EmailSender.findOne({
      _id: strategy.sender,
      organization,
    }).session(session).lean();

    if (!collection || !template || !sender) {
      throw new EmailCampaignExecutionError(
        400, "Strategy collection, template or sender is unavailable."
      );
    }

    const dynamicBlocks = (
      template.designBlocks || []
    ).filter((block: any) =>
      block.type === "dynamic_collection"
    );

    if (
      !dynamicBlocks.length ||
      dynamicBlocks.some((block: any) =>
        String(block.dynamicCollection?.collectionId) !==
        String(strategy.collection)
      )
    ) {
      throw new EmailCampaignExecutionError(
        400, "Template collection configuration has changed."
      );
    }

    const audienceFilter: Record<string, unknown> = {
      organization,
      isActive: true,
      emailOptedIn: true,
    };

    if (strategy.audienceType === "selected") {
      audienceFilter._id = {
        $in: strategy.contactIds,
      };
    }

    const contacts = await EmailAudienceContact.find(
      audienceFilter
    ).sort({_id: 1})
      .limit(10001)
      .session(session).lean();

    if (contacts.length > 10000) {
      throw new EmailCampaignExecutionError(
        400, "Audience exceeds the 10000-recipient limit."
      );
    }

    const suppressed = await EmailSuppression.find({
      organization,
      email: {$in: contacts.map(row => row.email)},
    }).select("email").session(session).lean();

    const excluded = new Set(
      suppressed.map(row =>
        String(row.email).trim().toLowerCase()
      )
    );

    const seen = new Set<string>();

    const eligible = contacts.filter(row => {
      const email = String(row.email).trim().toLowerCase();

      if (
        !email ||
        excluded.has(email) ||
        seen.has(email)
      ) return false;

      seen.add(email);
      return true;
    });

    if (!eligible.length) {
      throw new EmailCampaignExecutionError(
        400, "No consenting, non-suppressed recipients found."
      );
    }

    // Validate current catalog content before creating a campaign.
    const rendered = await renderCatalogEmail(
      String(organization),
      template,
      strategy.executionMode === "live" ? "live" : "design",
      session
    );

    validateEmailVariables(rendered);

    const campaignId = new Types.ObjectId();
    const executionId = new Types.ObjectId();

    const campaignName = (
      strategy.name + " - " +
      now.toISOString().slice(0, 16).replace("T", " ") +
      " UTC"
    ).slice(0, 150);

    await EmailCampaign.create([{
      _id: campaignId,
      organization,
      name: campaignName,
      description: (
        "Generated by marketing strategy: " + strategy.name
      ).slice(0, 1000),
      sender: strategy.sender,
      template: strategy.template,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text || "",
      executionMode: strategy.executionMode,
      status: "scheduled",
      scheduledAt: now,
      scheduledRequestId: "strategy:" + String(executionId),
      timezone: strategy.timezone,
      dailySendLimit: strategy.dailySendLimit,
      createdBy: actor,
      updatedBy: actor,
    }], {session});

    // Batch insertion remains within the same transaction.
    for (let offset = 0; offset < eligible.length; offset += 500) {
      await EmailCampaignRecipient.insertMany(
        eligible.slice(offset, offset + 500).map(row => ({
          organization,
          campaign: campaignId,
          audienceContact: row._id,
          email: String(row.email).trim().toLowerCase(),
          name: row.name || "",
          addedBy: actor,
        })),
        {session, ordered: true}
      );
    }

    const [execution] =
      await EmailMarketingStrategyExecution.create([{
        _id: executionId,
        organization,
        strategy: strategyId,
        executionKey,
        scheduledFor: scheduledFor || now,
        triggeredBy,
        campaign: campaignId,
        status: "queued",
        executionMode: strategy.executionMode,
        recipientCount: eligible.length,
        startedAt: now,
      }], {session});

    const schedule = {
      ...strategy,
      frequency: strategy.frequency as
        "once" | "daily" | "weekly" | "monthly",
    };

    const nextExecutionAt =
      triggeredBy === "automatic"
        ? calculateNextMarketingExecution(schedule, now)
        : strategy.nextExecutionAt;

    await EmailMarketingStrategy.updateOne({
      _id: strategyId,
      organization,
    }, {
      $set: {
        lastExecutionAt: now,
        lastCampaign: campaignId,
        nextExecutionAt,
        lastError: "",
        ...(triggeredBy === "automatic" &&
          !nextExecutionAt
          ? {status: "paused"}
          : {}),
      },
    }, {session});

    return execution.toObject();
  });
}

// Reconcile campaign generation history with the existing engine.
export async function reconcileMarketingExecutions() {
  const executions =
    await EmailMarketingStrategyExecution.find({
      status: "queued",
      completedAt: null,
      campaign: {$ne: null},
    }).sort({updatedAt: 1}).limit(100).lean();

  for (const execution of executions) {
    const campaign = await EmailCampaign.findOne({
      _id: execution.campaign,
      organization: execution.organization,
    }).select("status scheduleError").lean();

    if (!campaign) {
      await EmailMarketingStrategyExecution.updateOne({
        _id: execution._id,
        status: "queued",
      }, {
        $set: {
          status: "failed",
          errorMessage: "Generated campaign is unavailable.",
          completedAt: new Date(),
        },
      });

      continue;
    }

    const run = await EmailCampaignRun.exists({
      organization: execution.organization,
      campaign: execution.campaign,
      requestId: "strategy:" + String(execution._id),
    });

    if (run) {
      await EmailMarketingStrategyExecution.updateOne({
        _id: execution._id,
        status: "queued",
      }, {
        $set: {
          status: "queued",
          completedAt: execution.completedAt || new Date(),
        },
      });
    } else if (
      ["failed", "cancelled"].includes(campaign.status)
    ) {
      await EmailMarketingStrategyExecution.updateOne({
        _id: execution._id,
        status: "queued",
      }, {
        $set: {
          status: campaign.status === "cancelled"
            ? "skipped" : "failed",
          errorMessage: campaign.scheduleError ||
            "Campaign execution could not start.",
          completedAt: new Date(),
        },
      });
    }
  }
}
