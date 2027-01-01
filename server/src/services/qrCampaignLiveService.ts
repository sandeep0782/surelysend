import { synchronizeCampaignConsent } from "./campaignConsentSyncService";
import { checkContactEligibility } from "./contactEligibilityService";
import mongoose from "mongoose";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";
import CampaignRecipient from "../models/CampaignRecipient";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import WhatsAppQrConnection from "../models/WhatsAppQrConnection";
import {
  getQrEngineSessionById,
  sendQrEngineTestMessage,
  sendQrEngineImageMessage,
  sendQrEngineProductPreview,
} from "./whatsAppQrEngineService";
import { QR_CAMPAIGN_CONFIG } from "./qrCampaignConfig";
import { buildQrImageCaption } from "../utils/buildQrImageCaption";
import { getRequiredOrganizationQrSettings } from "./organizationQrSettingsService.js";
import { reserveCombinedQrCampaignQuota } from "./qrCampaignCombinedQuotaService";
import {
  getAuthorizedQrTestPhone,
  qrConsentFilter,
  qrRecipientConsentFilter,
} from "./qrAuthorizedTestService";


async function isAuthorizedQrRecipient(
  organization: any,
  campaign: any,
  phoneNumber: string,
): Promise<boolean> {
  const db = mongoose.connection.db;
  if (!db) return false;

  const authorization = await db
    .collection("qrproductionauthorizations")
    .findOne({ organization, campaign });

  if (!authorization || !Array.isArray(authorization.authorizedContacts)) {
    return false;
  }

  const phone = phoneNumber.replace(/\D/g, "");

  const contacts = await Contact.find({
    organization,
    _id: { $in: authorization.authorizedContacts },
  }).select("phoneNumber").lean();

  return contacts.some(
    (contact) => contact.phoneNumber.replace(/\D/g, "") === phone,
  );
}

const activeRuns = new Set<string>();

export async function processQrCampaignLive(runId: string): Promise<void> {
  if (!QR_CAMPAIGN_CONFIG.liveEnabled) return;
  if (activeRuns.has(runId)) return;

  activeRuns.add(runId);

  try {
    const run = await CampaignRun.findOne({
      _id: runId,
      mode: "live",
      status: { $in: ["queued", "running"] },
      totalRecipients: { $gte: 1 },
    });

    if (!run) return;

    // Fail closed: every live run requires explicitly saved
    // settings for its own organization.
    const qrSettings = await getRequiredOrganizationQrSettings(
      String(run.organization),
    );

    if (run.totalRecipients < 1 || run.totalRecipients > 100 || qrSettings.maxRecipientsPerCampaign < run.totalRecipients) {
      console.warn("[QR LIVE] Organization campaign limit exceeded", {
        runId,
        organizationId: String(run.organization),
      });
      return;
    }

    // Preserve uncertain outcomes across server restarts.
    // Never automatically retry a recipient already claimed for sending.
    const unresolved = await CampaignRunRecipient.findOne({
      campaignRun: run._id,
      organization: run.organization,
      status: "sending",
    }).select("_id status");

    if (run.qrProcessingRecipient || unresolved) {
      console.warn("[QR LIVE] Manual review required", {
        runId,
        recipientId: String(run.qrProcessingRecipient ?? unresolved?._id),
        status: unresolved?.status ?? "processing",
      });
      return;
    }

    if (run.nextSendAt && run.nextSendAt > new Date()) return;

    const campaign = await Campaign.findOne({
      _id: run.campaign,
      organization: run.organization,
      senderType: "qr-session",
      status: "running",
    });

    if (!campaign?.whatsAppQrConnection || !campaign.messageText?.trim()) {
      return;
    }

    const connection = await WhatsAppQrConnection.findOne({
      _id: campaign.whatsAppQrConnection,
      organization: run.organization,
      isActive: true,
    }).select("+sessionKey");

    if (!connection) return;

    const recipient = await CampaignRunRecipient.findOne({
      campaignRun: run._id,
      organization: run.organization,
      status: "pending",
    });

    if (!recipient) {
      const unfinished = await CampaignRunRecipient.exists({
        campaignRun: run._id,
        status: { $in: ["pending", "queued", "sending", "send_unknown"] },
      });

      if (unfinished) return;

      const now = new Date();

      await CampaignRun.updateOne(
        { _id: run._id, mode: "live" },
        { $set: { status: "completed", completedAt: now, nextSendAt: null } },
      );

      await Campaign.updateOne(
        { _id: campaign._id, organization: run.organization },
        { $set: { status: "completed", completedAt: now } },
      );

      return;
    }


    const runRecipientCount = await CampaignRunRecipient.countDocuments({
      campaignRun: run._id,
      organization: run.organization,
    });

    const authorizedRecipient = await isAuthorizedQrRecipient(
      run.organization,
      campaign._id,
      recipient.phoneNumber,
    );

    if (
      !authorizedRecipient ||
      runRecipientCount !== run.totalRecipients ||
      runRecipientCount < 1 ||
      runRecipientCount > 100
    ) {
      console.warn("[QR LIVE] Unauthorized recipient or run", { runId });
      return;
    }

    const session = await getQrEngineSessionById(connection.sessionKey);
    if (session.session.status !== "connected") return;

    const now = new Date();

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
        ...qrRecipientConsentFilter(now),
      }),
      Contact.exists({
        organization: run.organization,
        phoneNumber: recipient.phoneNumber,
        ...qrConsentFilter(now),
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

    const skipReason = suppressed
      ? "RECIPIENT_OPTED_OUT"
      : !eligibility.eligible
        ? eligibility.reason
        : !consent
          ? "CAMPAIGN_CONSENT_NOT_VALID"
          : "MASTER_CONTACT_CONSENT_NOT_VALID";

    if (
      !consent ||
      !masterConsent ||
      suppressed ||
      !eligibility.eligible
    ) {
      await CampaignRunRecipient.updateOne(
        { _id: recipient._id, status: "pending" },
        {
          $set: {
            status: "skipped",
            failureReason: skipReason,
          },
        },
      );
      return;
    }

    const slot = await CampaignRun.findOneAndUpdate(
      {
        _id: run._id,
        mode: "live",
        qrProcessingRecipient: null,
        status: { $in: ["queued", "running"] },
      },
      {
        $set: {
          status: "running",
          startedAt: run.startedAt ?? now,
          qrProcessingRecipient: recipient._id,
          qrProcessingStartedAt: now,
          nextSendAt: new Date(now.getTime() + qrSettings.sendIntervalMs),
        },
      },
      { returnDocument: "after" },
    );

    if (!slot) return;

    const stillRunning = await Campaign.exists({
      _id: campaign._id,
      organization: run.organization,
      status: "running",
    });

    if (!stillRunning) {
      await CampaignRun.updateOne(
        {
          _id: run._id,
          qrProcessingRecipient: recipient._id,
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

    // Atomically reserve organization-wide and connection quotas.
    // Neither counter advances if either quota is unavailable.
    let quota;

    try {
      quota = await reserveCombinedQrCampaignQuota(
        run.organization,
        connection._id,
        now,
      );
    } catch (error) {
      console.error("[QR LIVE] Quota reservation failed", {
        runId,
        organizationId: String(run.organization),
        error,
      });

      // Fail closed. Do not claim or send the recipient.
      // Release the run lock so an operator can investigate.
      await CampaignRun.updateOne(
        {
          _id: run._id,
          qrProcessingRecipient: recipient._id,
        },
        {
          $set: {
            qrProcessingRecipient: null,
            qrProcessingStartedAt: null,
            nextSendAt: new Date(
              Date.now() + QR_CAMPAIGN_CONFIG.pollIntervalMs,
            ),
          },
        },
      );

      return;
    }

    if (!quota.allowed) {
      await CampaignRun.updateOne(
        { _id: run._id, qrProcessingRecipient: recipient._id },
        {
          $set: {
            qrProcessingRecipient: null,
            qrProcessingStartedAt: null,
            nextSendAt: quota.nextAvailableAt,
          },
        },
      );
      return;
    }

    const claimed = await CampaignRunRecipient.updateOne(
      { _id: recipient._id, status: "pending" },
      { $set: { status: "sending" } },
    );

    if (!claimed.modifiedCount) return;

    try {
      const activeCampaign = await Campaign.exists({
        _id: campaign._id,
        organization: run.organization,
        status: "running",
      });

      if (!activeCampaign) {
        await CampaignRunRecipient.updateOne(
          { _id: recipient._id, status: "sending" },
          { $set: { status: "pending" } },
        );
        await CampaignRun.updateOne(
          {
            _id: run._id,
            qrProcessingRecipient: recipient._id,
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

      const imageUrl = campaign.headerImageUrl?.trim();
      const qrCaption = buildQrImageCaption(
        campaign.messageText || "",
        campaign.productUrl,
      );

      const productUrl = campaign.productUrl?.trim();

      const sendMode =
        qrSettings.defaultQrMessageFormat === "product-preview" && productUrl
          ? "product-preview"
          : imageUrl
            ? "image-with-caption"
            : productUrl
              ? "product-preview"
              : "text";

      console.log("[QR CAMPAIGN DEBUG]", {
        campaignId: String(campaign._id),
        campaignName: campaign.name,
        hasProductUrl: Boolean(productUrl),
        hasImage: Boolean(imageUrl),
        configuredFormat: qrSettings.defaultQrMessageFormat,
        sendMode,
      });

      // Final safety gate immediately before the QR engine call.
      // Never send to a recipient whose authorization or consent changed.
      const finalNow = new Date();

      const [
        finalAuthorizedPhone,
        finalCampaignConsent,
        finalMasterConsent,
        finalSuppression,
        finalCampaignActive,
        finalRunActive,
        finalRecipientCount,
      ] = await Promise.all([
        isAuthorizedQrRecipient(run.organization, campaign._id, recipient.phoneNumber),
        CampaignRecipient.exists({
          _id: recipient.recipient,
          campaign: campaign._id,
          organization: run.organization,
          phoneNumber: recipient.phoneNumber,
          ...qrRecipientConsentFilter(finalNow),
        }),
        Contact.exists({
          organization: run.organization,
          phoneNumber: recipient.phoneNumber,
          ...qrConsentFilter(finalNow),
        }),
        WhatsAppSuppression.exists({
          organization: run.organization,
          phoneNumber: recipient.phoneNumber,
        }),
        Campaign.exists({
          _id: campaign._id,
          organization: run.organization,
          status: "running",
        }),
        CampaignRun.exists({
          _id: run._id,
          organization: run.organization,
          mode: "live",
          status: "running",
          qrProcessingRecipient: recipient._id,
        }),
        CampaignRunRecipient.countDocuments({
          campaignRun: run._id,
          organization: run.organization,
        }),
      ]);

      // FINAL CENTRAL CONTACT ELIGIBILITY
      const finalEligibility = await checkContactEligibility(
        run.organization.toString(),
        recipient.phoneNumber,
      );

      const finalSkipReason = finalSuppression
        ? "RECIPIENT_OPTED_OUT"
        : !finalEligibility.eligible
          ? finalEligibility.reason
          : !finalAuthorizedPhone
            ? "QR_RECIPIENT_NOT_AUTHORIZED"
            : !finalCampaignConsent
              ? "CAMPAIGN_CONSENT_NOT_VALID"
              : !finalMasterConsent
                ? "MASTER_CONTACT_CONSENT_NOT_VALID"
                : !finalCampaignActive
                  ? "CAMPAIGN_NOT_ACTIVE"
                  : !finalRunActive
                    ? "CAMPAIGN_RUN_NOT_ACTIVE"
                    : "QR_RECIPIENT_COUNT_INVALID";

      if (
        !finalEligibility.eligible ||
        !finalAuthorizedPhone ||
        !finalCampaignConsent ||
        !finalMasterConsent ||
        finalSuppression ||
        !finalCampaignActive ||
        !finalRunActive ||
        finalRecipientCount !== run.totalRecipients || finalRecipientCount > 100
      ) {
        console.warn("[QR LIVE] Final safety validation failed", {
          runId,
          recipientId: String(recipient._id),
        });

        await CampaignRunRecipient.updateOne(
          { _id: recipient._id, status: "sending" },
          {
            $set: {
              status: "skipped",
              failureReason: finalSkipReason,
            },
          },
        );

        await CampaignRun.updateOne(
          {
            _id: run._id,
            qrProcessingRecipient: recipient._id,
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

      const result =
        sendMode === "product-preview" && productUrl
          ? await sendQrEngineProductPreview(
              connection.sessionKey,
              recipient.phoneNumber,
              productUrl,
              qrCaption,
              imageUrl || "",
            )
          : sendMode === "image-with-caption" && imageUrl
            ? await sendQrEngineImageMessage(
                connection.sessionKey,
                recipient.phoneNumber,
                imageUrl,
                qrCaption,
              )
            : await sendQrEngineTestMessage(
                connection.sessionKey,
                recipient.phoneNumber,
                qrCaption,
              );

      if (!result.success || !result.messageId) {
        throw new Error("QR engine did not confirm a message ID");
      }

      await CampaignRunRecipient.updateOne(
        { _id: recipient._id, status: "sending" },
        {
          $set: {
            status: "sent",
            metaMessageId: result.messageId,
            sentAt: new Date(),
            failureReason: "",
          },
        },
      );

      await CampaignRun.updateOne(
        { _id: run._id, qrProcessingRecipient: recipient._id },
        {
          $set: {
            qrProcessingRecipient: null,
            qrProcessingStartedAt: null,
            lastSentAt: new Date(),
          },
          $inc: {
            sentCount: 1,
          },
        },
      );

      await Campaign.updateOne(
        { _id: campaign._id, organization: run.organization },
        { $inc: { sentCount: 1 } },
      );

      console.log("[QR LIVE] Message accepted", {
        runId,
        recipientId: String(recipient._id),
        messageId: result.messageId,
      });

      // Finish immediately when every recipient has a final outcome.
      const remaining = await CampaignRunRecipient.exists({
        campaignRun: run._id,
        organization: run.organization,
        status: {
          $in: ["pending", "queued", "sending", "send_unknown"],
        },
      });

      if (!remaining) {
        const completedAt = new Date();

        await CampaignRun.updateOne(
          { _id: run._id, mode: "live", status: "running" },
          {
            $set: {
              status: "completed",
              completedAt,
              nextSendAt: null,
            },
          },
        );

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

        console.log("[QR LIVE] Campaign completed", { runId });
      }
    } catch (error) {
      await CampaignRunRecipient.updateOne(
        { _id: recipient._id, status: "sending" },
        {
          $set: {
            status: "send_unknown",
            failureReason:
              error instanceof Error ? error.message : String(error),
          },
        },
      );

      console.error("[QR LIVE] Outcome unknown; automatic retry disabled", {
        runId,
        recipientId: String(recipient._id),
      });
    }
  } finally {
    activeRuns.delete(runId);
  }
}
