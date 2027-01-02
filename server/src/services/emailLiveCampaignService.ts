import { renderCatalogEmail } from "./emailCatalogRenderService.js";

import { EmailTemplate } from "../models/EmailCampaignModels";

import mongoose, { Types } from "mongoose";
import { z } from "zod";
import {
  validateEmailVariables,
} from "./emailTemplateRenderService.js";

import Contact from "../models/Contact.js";
import { Organization } from "../models/Organization.js";

import {
  EmailCampaign,
  EmailCampaignRecipient,
  EmailCampaignRun,
  EmailCampaignRunRecipient,
  EmailAudienceContact,
  EmailSuppression,
} from "../models/EmailCampaignModels.js";

import {
  EmailCampaignExecutionError,
} from "./emailCampaignExecutionService.js";

import {
  requireLiveEmailConfiguration,
} from "./emailLiveConfiguration.js";

const editableStatuses = ["draft", "completed", "failed", "cancelled"];

const emailSchema = z.string().trim().toLowerCase().email().max(254);

export async function queueLiveEmailCampaign(
  org: Types.ObjectId,
  id: Types.ObjectId,
  userId: Types.ObjectId,
  requestId: string,
  scheduled = false
) {
  return mongoose.connection.transaction(async session => {
    const previous = await EmailCampaignRun.findOne({
      organization: org,
      campaign: id,
      requestId: requestId,
    }).session(session).lean();

    if (previous) {
      if (previous.mode !== "live") {
        throw new EmailCampaignExecutionError(
          409, "Request belongs to another execution mode."
        );
      }
      return previous;
    }

    if (!await Organization.exists({
      _id: org,
      status: "active",
    }).session(session)) {
      throw new EmailCampaignExecutionError(
        403,
        "Organization is no longer active."
      );
    }

    const campaign = await EmailCampaign.findOneAndUpdate(
      {
        _id: id,
        organization: org,
        executionMode: "live",
        ...(scheduled
          ? {
              status: "scheduled",
              scheduledRequestId: requestId,
              scheduledAt: { $lte: new Date(), $type: "date" },
            }
          : { status: { $in: editableStatuses } }),
      },
      {
        $set: {
          status: "running",
          updatedBy: userId,
        },
      },
      {
        session,
        returnDocument: "after",
      }
    );

    if (!campaign) {
      throw new EmailCampaignExecutionError(
        409,
        "Campaign is unavailable for execution."
      );
    }

    const configuration = await requireLiveEmailConfiguration(
      org, campaign.sender, session
    );

    try {
      if (campaign.template) {
        const latestTemplate = await EmailTemplate.findOne({
          _id: campaign.template,
          organization: campaign.organization,
          isActive: true,
        }).session(session).lean();

        if (!latestTemplate) {
          throw new Error(
            "Linked email template is unavailable or inactive."
          );
        }

        const rendered = await renderCatalogEmail(
          String(org),
          latestTemplate,
          "live",
          session
        );

        campaign.subject = rendered.subject;
        campaign.html = rendered.html;
        campaign.text = rendered.text;
      }

      validateEmailVariables(campaign);
    } catch (error) {
      throw new EmailCampaignExecutionError(
        400,
        error instanceof Error
          ? error.message
          : "Invalid email template variables."
      );
    }

    const recipients = await EmailCampaignRecipient.find({
      organization: org,
      campaign: id,
    }).limit(10001).session(session).lean();

    if (!recipients.length) {
      throw new EmailCampaignExecutionError(400, "Add at least one recipient.");
    }

    if (recipients.length > 10000) {
      throw new EmailCampaignExecutionError(400, "Maximum 10000 recipients per run.");
    }

    const sharedIds = recipients
      .filter(row => row.contact)
      .map(row => row.contact);

    const audienceIds = recipients
      .filter(row => row.audienceContact)
      .map(row => row.audienceContact);

    const shared = await Contact.find({
      _id: { $in: sharedIds },
      organization: org,
      isActive: true,
      emailOptedIn: true,
      consentStatus: { $ne: "opted_out" },
    }).select("_id email").session(session).lean();

    const audience = await EmailAudienceContact.find({
      _id: { $in: audienceIds },
      organization: org,
      isActive: true,
      emailOptedIn: true,
    }).select("_id email").session(session).lean();

    const suppressed = await EmailSuppression.find({
      organization: org,
      email: { $in: recipients.map(row => row.email) },
    }).select("email").session(session).lean();

    const sharedEmails = new Map(
      shared.map(row => [
        String(row._id),
        String(row.email || "").trim().toLowerCase(),
      ] as const)
    );

    const audienceEmails = new Map(
      audience.map(row => [
        String(row._id),
        String(row.email || "").trim().toLowerCase(),
      ] as const)
    );

    const blocked = new Set(
      suppressed.map(row => row.email)
    );

    const latest = await EmailCampaignRun.findOne({
      organization: org,
      campaign: id,
    }).sort({ runNumber: -1 }).session(session).lean();

    const runId = new Types.ObjectId();
    const now = new Date();

    let pendingCount = 0;
    let skippedCount = 0;

    const snapshots = recipients.map(row => {
      const eligible =
        Boolean(row.contact) !== Boolean(row.audienceContact) &&
        (
          row.contact
            ? sharedEmails.get(String(row.contact)) === row.email
            : audienceEmails.get(String(row.audienceContact)) === row.email
        ) &&
        emailSchema.safeParse(row.email).success &&
        !blocked.has(row.email);

      if (eligible) {
        pendingCount++;
      } else {
        skippedCount++;
      }

      return {
        organization: org,
        campaign: id,
        run: runId,
        sender: campaign.sender || null,
        contact: row.contact || null,
        audienceContact: row.audienceContact || null,
        email: row.email,
        name: row.name || "",
        status: eligible ? "pending" : "skipped",
        idempotencyKey: String(runId) + ":" + String(row._id),
        errorMessage: eligible
          ? ""
          : blocked.has(row.email)
            ? "Email address is suppressed."
            : "Contact is unavailable or email consent is missing.",
      };
    });

    const [run] = await EmailCampaignRun.create([{
      _id: runId,
      organization: org,
      campaign: id,
      sender: campaign.sender || null,
      runNumber: (latest?.runNumber || 0) + 1,
      requestId: requestId,
      mode: "live",
      settingsRevision: configuration.settings.revision,
      dailySendLimit: campaign.dailySendLimit || 100,
      subject: campaign.subject,
      html: campaign.html,
      text: campaign.text || "",
      status: pendingCount ? "queued" : "completed",
      totalRecipients: snapshots.length,
      simulatedCount: 0,
      skippedCount,
      startedAt: pendingCount ? null : now,
      completedAt: pendingCount ? null : now,
      nextExecutionAt: pendingCount ? now : null,
      createdBy: userId,
    }], { session });

    await EmailCampaignRunRecipient.insertMany(
      snapshots,
      { session, ordered: true }
    );

    await EmailCampaign.updateOne(
      {
        _id: id,
        organization: org,
        status: "running",
      },
      {
        $set: {
          status: pendingCount ? "running" : "completed",
          scheduledAt: null,
          scheduledRequestId: "",
          scheduleError: "",
          updatedBy: userId,
        },
      },
      { session }
    );

    return run.toObject();
  });
}
