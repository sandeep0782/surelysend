import { synchronizeCampaignConsent } from "./campaignConsentSyncService";
import { checkContactEligibility } from "./contactEligibilityService";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";
import CampaignRecipient from "../models/CampaignRecipient";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import WhatsAppQrConnection from "../models/WhatsAppQrConnection";
import { getQrEngineSessionById } from "./whatsAppQrEngineService";
import { QR_CAMPAIGN_CONFIG } from "./qrCampaignConfig";
import {
  getEffectiveQrCampaignSettings,
} from "./qrCampaignRuntimeSettings.js";
import { reserveQrCampaignDailyQuota } from "./qrCampaignQuotaService";

const activeQrRuns = new Set<string>();

export async function processQrCampaignDryRun(runId: string): Promise<void> {
  if (activeQrRuns.has(runId)) return;

  activeQrRuns.add(runId);

  try {
  if (!QR_CAMPAIGN_CONFIG.dryRun) {
    throw new Error("QR dry-run processor cannot run in live mode.");
  }

  const run = await CampaignRun.findOne({
    _id: runId,
    mode: "dry_run",
    status: { $in: ["queued", "running"] },
  });

  if (!run) return;

  // Recover a processing marker left behind by a server restart.
  // Do not reprocess a recipient whose outcome is already recorded.
  if (run.qrProcessingRecipient) {
    const previous = await CampaignRunRecipient.findOne({
      _id: run.qrProcessingRecipient,
      campaignRun: run._id,
      organization: run.organization,
    }).select("status");

    if (previous && ["pending", "queued", "sending"].includes(previous.status)) {
      if (run.nextSendAt && run.nextSendAt > new Date()) {
        return;
      }

      if (previous.status !== "pending") {
        console.warn("[QR CAMPAIGN RECOVERY REQUIRES REVIEW]", {
          runId,
          recipientId: previous._id.toString(),
          status: previous.status,
        });
        return;
      }

      console.log("[QR CAMPAIGN DRY RUN RECOVERY]", {
        runId,
        recipientId: previous._id.toString(),
        status: previous.status,
        realMessageSent: false,
      });

      await CampaignRun.updateOne(
        {
          _id: run._id,
          mode: "dry_run",
          qrProcessingRecipient: previous._id,
        },
        {
          $set: {
            qrProcessingRecipient: null,
            qrProcessingStartedAt: null,
          },
        },
      );
      return;
    }

    await CampaignRun.updateOne(
      {
        _id: run._id,
        qrProcessingRecipient: run.qrProcessingRecipient,
      },
      {
        $set: {
          qrProcessingRecipient: null,
          qrProcessingStartedAt: null,
        },
      },
    );

    // Recalculate the total from persisted recipient outcomes.
    const simulatedCount = await CampaignRunRecipient.countDocuments({
      campaignRun: run._id,
      organization: run.organization,
      status: "simulated",
    });

    await CampaignRun.updateOne(
      { _id: run._id, mode: "dry_run" },
      { $set: { simulatedCount } },
    );

    // Stop this cycle after recovery; the next poll can resume normally.
    return;
  }

  const campaign = await Campaign.findOne({
    _id: run.campaign,
    organization: run.organization,
    senderType: "qr-session",
    status: "running",
  });

  if (!campaign?.whatsAppQrConnection) return;

  const connection = await WhatsAppQrConnection.findOne({
    _id: campaign.whatsAppQrConnection,
    organization: run.organization,
    isActive: true,
  }).select("+sessionKey");

  if (!connection) return;

  let session: Awaited<ReturnType<typeof getQrEngineSessionById>>;

  try {
    session = await getQrEngineSessionById(connection.sessionKey);
  } catch (error) {
    await CampaignRun.updateOne(
      {
        _id: run._id,
        mode: "dry_run",
        status: { $in: ["queued", "running"] },
      },
      {
        $set: {
          nextSendAt: new Date(
            Date.now() + (await getEffectiveQrCampaignSettings()).sendIntervalMs,
          ),
        },
      },
    );

    console.warn("[QR CAMPAIGN ENGINE UNAVAILABLE]", {
      runId,
      error: error instanceof Error ? error.message : String(error),
    });
    return;
  }

  if (session.session.status !== "connected") {
    await CampaignRun.updateOne(
      {
        _id: run._id,
        mode: "dry_run",
        status: { $in: ["queued", "running"] },
      },
      {
        $set: {
          nextSendAt: new Date(
            Date.now() + (await getEffectiveQrCampaignSettings()).sendIntervalMs,
          ),
        },
      },
    );

    console.warn("[QR CAMPAIGN PAUSED - DISCONNECTED]", { runId });
    return;
  }

  const now = new Date();

  if (run.nextSendAt && run.nextSendAt > now) return;

  const recipient = await CampaignRunRecipient.findOne({
    campaignRun: run._id,
    organization: run.organization,
    status: "pending",
  }).sort({ createdAt: 1 });

  if (!recipient) {
    const unfinished = await CampaignRunRecipient.exists({
      campaignRun: run._id,
      organization: run.organization,
      status: { $in: ["pending", "queued", "sending"] },
    });

    if (unfinished) return;

    const completedAt = new Date();

    const completion = await CampaignRun.updateOne(
      {
        _id: run._id,
        status: { $in: ["queued", "running"] },
      },
      {
        $set: {
          status: "completed",
          completedAt,
          nextSendAt: null,
        },
      },
    );

    if (completion.modifiedCount) {
      await Campaign.updateOne(
        {
          _id: campaign._id,
          organization: run.organization,
          status: "running",
        },
        {
          $set: {
            status: "completed",
            completedAt,
          },
        },
      );

      console.log("[QR CAMPAIGN DRY RUN COMPLETED]", {
        runId,
        realMessageSent: false,
      });
    }

    return;
  }

  // Reserve the next processing slot before changing recipient status.
  // The reservation persists across server restarts.
  const nextSendAt = new Date(
    now.getTime() + (await getEffectiveQrCampaignSettings()).sendIntervalMs,
  );

  const slot = await CampaignRun.findOneAndUpdate(
    {
      qrProcessingRecipient: null,
      _id: run._id,
      mode: "dry_run",
      status: { $in: ["queued", "running"] },
      $or: [
        { nextSendAt: null },
        { nextSendAt: { $exists: false } },
        { nextSendAt: { $lte: now } },
      ],
    },
    {
      $set: {
        status: "running",
        startedAt: run.startedAt ?? now,
        nextSendAt,
        lastSentAt: now,
        qrProcessingRecipient: recipient._id,
        qrProcessingStartedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!slot) return;

  // Reserve shared daily capacity before processing a recipient.
  const quota = await reserveQrCampaignDailyQuota(
    run.organization,
    connection._id,
    now,
  );

  if (!quota.allowed) {
    await CampaignRun.updateOne(
      {
        _id: run._id,
        mode: "dry_run",
        status: { $in: ["queued", "running"] },
        qrProcessingRecipient: recipient._id,
      },
      {
        $set: {
          nextSendAt: quota.nextAvailableAt,
          qrProcessingRecipient: null,
          qrProcessingStartedAt: null,
        },
      },
    );

    console.log("[QR CAMPAIGN DAILY LIMIT REACHED]", {
      runId,
      dayKey: quota.dayKey,
      nextAvailableAt: quota.nextAvailableAt,
    });

    return;
  }


  // CAMPAIGN CONSENT SYNCHRONIZATION
  await synchronizeCampaignConsent(
    String(run.organization),
    String(campaign._id),
    String(recipient.recipient),
    recipient.phoneNumber,
  );

  const [consent, masterConsent, suppressed] = await Promise.all([
    CampaignRecipient.exists({
      _id: recipient.recipient,
      campaign: campaign._id,
      organization: run.organization,
      phoneNumber: recipient.phoneNumber,
      optedIn: true,
      optedInAt: { $ne: null, $lte: now },
      optInSource: { $exists: true, $nin: ["", null] },
    }),
    Contact.exists({
      organization: run.organization,
      phoneNumber: recipient.phoneNumber,
      optedIn: true,
      isActive: true,
      optedInAt: { $ne: null, $lte: now },
      optInSource: { $exists: true, $nin: ["", null] },
    }),
    WhatsAppSuppression.exists({
      organization: run.organization,
      phoneNumber: recipient.phoneNumber,
    }),
  ]);

  // CENTRAL QR CONTACT ELIGIBILITY
  const eligibility = await checkContactEligibility(
    run.organization.toString(),
    recipient.phoneNumber,
  );

  const eligible = Boolean(
    consent &&
    masterConsent &&
    !suppressed &&
    eligibility.eligible
  );

  const skipReason = suppressed
    ? "RECIPIENT_OPTED_OUT"
    : !eligibility.eligible
      ? eligibility.reason
      : !consent
        ? "CAMPAIGN_CONSENT_NOT_VALID"
        : "MASTER_CONTACT_CONSENT_NOT_VALID";

  const result = await CampaignRunRecipient.updateOne(
    {
      _id: recipient._id,
      campaignRun: run._id,
      status: "pending",
    },
    {
      $set: {
        status: eligible ? "simulated" : "skipped",
        failureReason: eligible ? "" : skipReason,
      },
    },
  );

  if (!result.modifiedCount) return;

  // Derive the count from persisted outcomes to avoid double counting.
  const simulatedCount = await CampaignRunRecipient.countDocuments({
    campaignRun: run._id,
    organization: run.organization,
    status: "simulated",
  });

  await CampaignRun.updateOne(
    {
      _id: run._id,
      mode: "dry_run",
      qrProcessingRecipient: recipient._id,
    },
    {
      $set: {
        qrProcessingRecipient: null,
        qrProcessingStartedAt: null,
        simulatedCount,
      },
    },
  );

  console.log("[QR CAMPAIGN DRY RUN]", {
    runId,
    recipientId: recipient._id.toString(),
    status: eligible ? "simulated" : "skipped",
    nextSendAt: nextSendAt.toISOString(),
    realMessageSent: false,
  });
  } finally {
    activeQrRuns.delete(runId);
  }
}
