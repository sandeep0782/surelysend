import { EmailConversationMessage } from "../models/EmailEngagement.js";
import { instrumentEmail } from "./emailTrackingService.js";

import mongoose, { Types, type ClientSession } from "mongoose";
import { randomUUID } from "node:crypto";

import {
  isEmailRecipientEligible as eligible,
} from "./emailRecipientEligibilityService.js";
import { Organization } from "../models/Organization.js";
import {
  renderEmailMessage,
} from "./emailTemplateRenderService.js";
import { OrganizationEmailSettings } from "../models/OrganizationEmailSettings.js";

import {
  EmailCampaign,
  EmailCampaignRun,
  EmailCampaignRunRecipient,
} from "../models/EmailCampaignModels.js";

import {
  EmailCampaignExecutionError,
} from "./emailCampaignExecutionService.js";

import {
  globalEmailLiveAvailable,
  requireLiveEmailConfiguration,
} from "./emailLiveConfiguration.js";

import { queueLiveEmailCampaign } from "./emailLiveCampaignService.js";
import { createOrganizationSmtpTransport } from "./emailSmtpService.js";
import { createEmailUnsubscribeUrl } from "./emailUnsubscribeService.js";

const LEASE_MS = 10 * 60 * 1000;

let busy = false;
let started = false;

type ResultStatus = "sent" | "failed" | "skipped" | "uncertain" | "cancelled";

const counters: Record<ResultStatus, string> = {
  sent: "sentCount",
  failed: "failedCount",
  skipped: "skippedCount",
  uncertain: "uncertainCount",
  cancelled: "cancelledCount",
};

async function releaseLease(
  organization: unknown,
  token: string,
  session: ClientSession
) {
  await OrganizationEmailSettings.updateOne(
    { organization, mailLeaseToken: token },
    {
      $set: {
        mailLeaseToken: "",
        mailLeaseUntil: null,
      },
    },
    { session }
  );
}

async function pauseRun(
  run: any,
  message: string,
  session: ClientSession
) {
  const updated = await EmailCampaignRun.updateOne(
    {
      _id: run._id,
      organization: run.organization,
      status: { $in: ["queued", "running"] },
    },
    {
      $set: {
        status: "paused",
        lastError: message.slice(0, 500),
        nextExecutionAt: null,
      },
    },
    { session }
  );

  if (updated.matchedCount) {
    await EmailCampaign.updateOne(
      {
        _id: run.campaign,
        organization: run.organization,
        status: "running",
      },
      { $set: { status: "paused" } },
      { session }
    );
  }
}

export async function finalizeIfFinished(
  runId: unknown,
  organization: unknown,
  session: ClientSession
) {
  const run = await EmailCampaignRun.findOne({
    _id: runId,
    organization,
    status: { $in: ["queued", "running", "paused"] },
    mode: "live",
  }).session(session).lean();

  if (!run) return;

  if ((run.uncertainCount || 0) > 0) {
    await pauseRun(
      run,
      "Uncertain SMTP submission requires manual review.",
      session
    );
    return;
  }

  const remaining = await EmailCampaignRunRecipient.countDocuments({
    organization,
    run: runId,
    status: { $in: ["pending", "processing"] },
  }).session(session);

  if (remaining > 0) return;

  const status =
    !run.sentCount && ((run.failedCount || 0) + (run.uncertainCount || 0) > 0)
      ? "failed"
      : "completed";

  await EmailCampaignRun.updateOne(
    { _id: runId, organization },
    {
      $set: {
        status,
        completedAt: new Date(),
        nextExecutionAt: null,
      },
    },
    { session }
  );

  await EmailCampaign.updateOne(
    {
      _id: run.campaign,
      organization,
      status: { $in: ["running", "paused"] },
    },
    { $set: { status } },
    { session }
  );
}

async function claim(runId: unknown, organization: Types.ObjectId) {
  return mongoose.connection.transaction(async session => {
    const now = new Date();

    const run = await EmailCampaignRun.findOne({
      _id: runId,
      organization,
      mode: "live",
      status: { $in: ["queued", "running"] },
      nextExecutionAt: { $lte: now },
    }).session(session).lean();

    if (!run) return null;

    const campaign = await EmailCampaign.exists({
      _id: run.campaign,
      organization,
      executionMode: "live",
      status: "running",
    }).session(session);

    if (!campaign) return null;

    let configuration: Awaited<ReturnType<typeof requireLiveEmailConfiguration>>;

    try {
      configuration = await requireLiveEmailConfiguration(
        organization,
        run.sender,
        session
      );

      if (configuration.settings.revision !== run.settingsRevision) {
        throw new EmailCampaignExecutionError(
          409, "SMTP settings changed. Cancel and retrigger this run."
        );
      }
    } catch (error) {
      if (!(error instanceof EmailCampaignExecutionError)) throw error;

      await pauseRun(run, error.message, session);
      return null;
    }

    const token = randomUUID();

    const locked = await OrganizationEmailSettings.findOneAndUpdate(
      {
        _id: configuration.settings._id,
        organization,
        revision: run.settingsRevision,
        liveSendingEnabled: true,
        connectionStatus: "verified",

        $and: [
          {
            $or: [
              { mailLeaseUntil: null },
              { mailLeaseUntil: { $lte: now } },
            ],
          },
          {
            $or: [
              { nextEmailAt: null },
              { nextEmailAt: { $lte: now } },
            ],
          },
        ],
      },
      {
        $set: {
          mailLeaseToken: token,
          mailLeaseUntil: new Date(now.getTime() + LEASE_MS),
        },
      },
      {
        session,
        returnDocument: "after",
      }
    );

    if (!locked) {
      await EmailCampaignRun.updateOne(
        { _id: run._id, organization },
        { $set: { nextExecutionAt: new Date(now.getTime() + 5000) } },
        { session }
      );

      return null;
    }

    const row = await EmailCampaignRunRecipient.findOne({
      organization,
      run: run._id,
      status: "pending",
    }).sort({ _id: 1 }).session(session).lean();

    if (!row) {
      await releaseLease(organization, token, session);

      await EmailCampaignRun.updateOne(
        { _id: run._id, organization },
        { $set: { nextExecutionAt: new Date(now.getTime() + 10000) } },
        { session }
      );

      await finalizeIfFinished(run._id, organization, session);
      return null;
    }

    if (!await eligible(row, session)) {
      await EmailCampaignRunRecipient.updateOne(
        { _id: row._id, organization, status: "pending" },
        {
          $set: {
            status: "skipped",
            errorMessage: "Email consent is unavailable or address is suppressed.",
          },
        },
        { session }
      );

      await EmailCampaignRun.updateOne(
        { _id: run._id, organization },
        { $inc: { skippedCount: 1 } },
        { session }
      );

      await releaseLease(organization, token, session);
      await finalizeIfFinished(run._id, organization, session);

      return null;
    }

    // Count reservations, including uncertain submissions.
    const dailyWindow = new Date(now.getTime() - 86400000);
    const hourlyWindow = new Date(now.getTime() - 3600000);

    const daily = await EmailCampaignRunRecipient.countDocuments({
      organization,
      sendAttemptAt: { $gte: dailyWindow },
 }).session(session) + await EmailConversationMessage.countDocuments({ organization, direction: "outgoing", createdAt: { $gte: dailyWindow } }).session(session);

    const hourly = await EmailCampaignRunRecipient.countDocuments({
      organization,
      sendAttemptAt: { $gte: hourlyWindow },
 }).session(session) + await EmailConversationMessage.countDocuments({ organization, direction: "outgoing", createdAt: { $gte: hourlyWindow } }).session(session);

    const campaignDaily = await EmailCampaignRunRecipient.countDocuments({
      organization,
      campaign: run.campaign,
      sendAttemptAt: { $gte: dailyWindow },
    }).session(session);

    if (
      daily >= configuration.settings.dailySendLimit ||
      hourly >= configuration.settings.hourlySendLimit ||
      campaignDaily >= run.dailySendLimit
    ) {
      await EmailCampaignRun.updateOne(
        { _id: run._id, organization },
        {
          $set: {
            nextExecutionAt: new Date(now.getTime() + 60000),
          },
        },
        { session }
      );

      await releaseLease(organization, token, session);
      return null;
    }

    const recipient = await EmailCampaignRunRecipient.findOneAndUpdate(
      { _id: row._id, organization, status: "pending" },
      {
        $set: {
          status: "processing",
          claimToken: token,
          sendAttemptAt: now,
        },
      },
      {
        session,
        returnDocument: "after",
      }
    ).lean();

    if (!recipient) {
      await releaseLease(organization, token, session);
      return null;
    }

    const nextEmailAt = new Date(
      now.getTime() + configuration.settings.sendIntervalSeconds * 1000
    );

    await OrganizationEmailSettings.updateOne(
      { organization, mailLeaseToken: token },
      { $set: { nextEmailAt } },
      { session }
    );

    await EmailCampaignRun.updateOne(
      { _id: run._id, organization },
      {
        $set: {
          status: "running",
          startedAt: run.startedAt || now,
          nextExecutionAt: nextEmailAt,
        },
      },
      { session }
    );

    return { run, recipient, token };
  });
}

async function recordResult(
  run: any,
  recipient: any,
  token: string,
  status: ResultStatus,
  message = "",
  messageId = "",
  pause = false
) {
  await mongoose.connection.transaction(async session => {
    const updated = await EmailCampaignRunRecipient.updateOne(
      {
        _id: recipient._id,
        organization: recipient.organization,
        status: "processing",
        claimToken: token,
      },
      {
        $set: {
          status,
          errorMessage: message.slice(0, 500),
          providerMessageId: messageId.slice(0, 250),
          ...(status === "sent" ? { sentAt: new Date() } : {}),
        },
      },
      { session }
    );

    if (updated.matchedCount) {
      await EmailCampaignRun.updateOne(
        {
          _id: run._id,
          organization: run.organization,
        },
        { $inc: { [counters[status]]: 1 } },
        { session }
      );

      if (pause) await pauseRun(run, message, session);
    }

    await releaseLease(run.organization, token, session);
    await finalizeIfFinished(run._id, run.organization, session);
  });
}

async function deliver(runId: unknown, organization: Types.ObjectId) {
  const claimed = await claim(runId, organization);

  if (!claimed) return;

  const { run, recipient, token } = claimed;

  let transport: Awaited<ReturnType<typeof createOrganizationSmtpTransport>> | null = null;
  let submitted = false;

  try {
    const configuration = await requireLiveEmailConfiguration(
      organization, run.sender
    );

    if (configuration.settings.revision !== run.settingsRevision) {
      throw new EmailCampaignExecutionError(
        409, "SMTP configuration changed. Campaign paused."
      );
    }

    transport = await createOrganizationSmtpTransport(
      configuration.settings,
      String(organization)
    );

    const active = await EmailCampaign.exists({
      _id: run.campaign,
      organization,
      status: "running",
      executionMode: "live",
    });

    const activeRun = await EmailCampaignRun.exists({
      _id: run._id,
      organization,
      status: "running",
    });

    const authorization = await OrganizationEmailSettings.exists({
      _id: configuration.settings._id,
      organization,
      revision: run.settingsRevision,
      connectionStatus: "verified",
      liveSendingEnabled: true,
      mailLeaseToken: token,
      mailLeaseUntil: { $gt: new Date() },
    });

    if (!active || !activeRun || !authorization || !globalEmailLiveAvailable()) {
      await recordResult(
        run, recipient, token, "skipped",
        "Campaign stopped or authorization withdrawn before submission."
      );
      return;
    }

    // Check consent again immediately before SMTP submission.
    if (!await eligible(recipient)) {
      await recordResult(
        run, recipient, token, "skipped",
        "Email consent withdrawn or address suppressed."
      );
      return;
    }

    const unsubscribeUrl = createEmailUnsubscribeUrl(
      String(organization),
      String(recipient._id)
    );

    let rendered: ReturnType<typeof renderEmailMessage>;

    try {
      const organizationData = await Organization.findOne({
        _id: organization,
      }).select("name").lean();

      rendered = renderEmailMessage(run, {
        customer_name: String(recipient.name || "").trim() || "Customer",
        customer_email: String(recipient.email),
        brand_name: String(
          organizationData?.name ||
          configuration.sender.fromName ||
          configuration.sender.name
        ),
        unsubscribe_url: unsubscribeUrl,
      });
    } catch (error) {
      await recordResult(
        run,
        recipient,
        token,
        "failed",
        error instanceof Error
          ? error.message
          : "Email personalization failed.",
        "",
        true
      );
      return;
    }

    const htmlFooter =
      '<div style="margin-top:24px;font-size:12px;color:#666">' +
      '<a href="' + unsubscribeUrl + '">Unsubscribe from these emails</a></div>';

    const html = /<\/body\s*>/i.test(rendered.html)
      ? rendered.html.replace(/<\/body\s*>/i, (match: string) => htmlFooter + match)
      : rendered.html + htmlFooter;

    const trackedHtml = await instrumentEmail(html, recipient, unsubscribeUrl);

    const currentClaim = await EmailCampaignRunRecipient.exists({
      _id: recipient._id,
      organization,
      run: run._id,
      status: "processing",
      claimToken: token,
    });

    const currentLease = await OrganizationEmailSettings.exists({
      _id: configuration.settings._id,
      organization,
      revision: run.settingsRevision,
      mailLeaseToken: token,
      mailLeaseUntil: { $gt: new Date() },
      liveSendingEnabled: true,
      connectionStatus: "verified",
    });

    const currentRun = await EmailCampaignRun.exists({
      _id: run._id,
      organization,
      mode: "live",
      status: "running",
    });

    const currentCampaign = await EmailCampaign.exists({
      _id: run.campaign,
      organization,
      executionMode: "live",
      status: "running",
    });

    if (
      !currentClaim ||
      !currentLease ||
      !currentRun ||
      !currentCampaign ||
      !globalEmailLiveAvailable() ||
      !await eligible(recipient)
    ) {
      await recordResult(
        run, recipient, token, "skipped",
        "Authorization or recipient permission withdrawn."
      );
      return;
    }

    submitted = true;

    const result = await transport.sendMail({
      from: {
        name: configuration.sender.fromName || configuration.sender.name,
        address: configuration.sender.fromEmail,
      },

      to: recipient.email,

      ...(configuration.settings.replyTo
        ? { replyTo: configuration.settings.replyTo }
        : {}),

      subject: rendered.subject,
      html: trackedHtml,

      text: (rendered.text || "Please view the HTML message.") +
        "\n\nUnsubscribe: " + unsubscribeUrl,

      headers: {
        "List-Unsubscribe": "<" + unsubscribeUrl + ">",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },

      disableFileAccess: true,
      disableUrlAccess: true,
    });

    if (!result.accepted.some((address: unknown) =>
      typeof address === "string" &&
      address.toLowerCase() === recipient.email
    )) {
      await recordResult(
        run, recipient, token, "uncertain",
        "SMTP acceptance was not confirmed. Manual review required.",
        "", true
      );
      return;
    }

    await recordResult(
      run, recipient, token, "sent", "",
      String(result.messageId || "")
    );

  } catch {
    await recordResult(
      run, recipient, token,
      submitted ? "uncertain" : "failed",
      submitted
        ? "SMTP submission uncertain. Automatic retry disabled."
        : "Unable to prepare SMTP delivery. Campaign paused.",
      "",
      true
    );
  } finally {
    transport?.close();
  }
}

async function recoverExpiredClaims() {
  const rows = await EmailCampaignRunRecipient.find({
    status: "processing",
    sendAttemptAt: {
      $lte: new Date(Date.now() - LEASE_MS),
    },
    claimToken: { $gt: "" },
  }).limit(10).lean();

  for (const row of rows) {
    const run = await EmailCampaignRun.findOne({
      _id: row.run,
      organization: row.organization,
      mode: "live",
    }).lean();

    if (!run) continue;

    await recordResult(
      run, row, row.claimToken, "uncertain",
      "Interrupted submission requires manual review. Automatic retry disabled.",
      "", true
    );
  }
}

async function processSchedules() {
  const due = await EmailCampaign.find({
    executionMode: "live",
    status: "scheduled",
    scheduledAt: { $lte: new Date(), $type: "date" },
    scheduledRequestId: { $gt: "" },
  }).sort({ scheduledAt: 1 }).limit(5).lean();

  for (const campaign of due) {
    try {
      await queueLiveEmailCampaign(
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
            scheduledRequestId: "",
            scheduleError: "Live scheduled execution could not start. Review email settings.",
          },
        }
      );
    }
  }
}

async function poll() {
  if (busy) return;
  busy = true;

  try {
    await recoverExpiredClaims();

    if (!globalEmailLiveAvailable()) return;

    await processSchedules();

    const runs = await EmailCampaignRun.find({
      mode: "live",
      status: { $in: ["queued", "running"] },
      nextExecutionAt: { $lte: new Date() },
    })
      .select("_id organization")
      .sort({ nextExecutionAt: 1, _id: 1 })
      .limit(10)
      .lean();

    for (const run of runs) {
      if (!globalEmailLiveAvailable()) break;

      await deliver(
        run._id,
        new Types.ObjectId(String(run.organization))
      );
    }
  } catch {
    console.error("[EMAIL LIVE] Worker operation failed. No automatic resend.");
  } finally {
    busy = false;
  }
}

export function startLiveEmailCampaignWorker() {
  if (
    started ||
    process.env.EMAIL_CAMPAIGN_WORKER_ENABLED === "false"
  ) return;

  started = true;

  void poll();

  const timer = setInterval(() => void poll(), 2000);
  timer.unref();

  console.log("[EMAIL LIVE] Worker registered. Live enabled:", globalEmailLiveAvailable());
}
