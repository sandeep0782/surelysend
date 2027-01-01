import { synchronizeCampaignConsent } from "./campaignConsentSyncService";
import { checkContactEligibility } from "./contactEligibilityService";
import mongoose from "mongoose";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";
import Contact from "../models/Contact";
import WhatsAppMessage from "../models/WhatsAppMessage";
import CampaignRecipient from "../models/CampaignRecipient";
import type { IWhatsAppMessage } from "../models/WhatsAppMessage";
import { validateCampaignTemplate } from "./whatsAppTemplateValidationService";

import {
  sendWhatsAppTemplate,
  WhatsAppSendError,
} from "./whatsAppMessageService";
import WhatsAppSuppression from "../models/WhatsAppSuppression";

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export async function processCampaignRun(runId: string): Promise<void> {
  // 1. Read the permanently assigned run mode.
  const runSnapshot = await CampaignRun.findById(runId);

  if (!runSnapshot) {
    throw new Error("Campaign run not found");
  }

  // Dry-run is always simulated, never sent to Meta.
  if (runSnapshot.mode !== "live") {
    const simulatedCount = await mongoose.connection.transaction(
      async (session) => {
        const run = await CampaignRun.findOneAndUpdate(
          {
            _id: runId,
            status: "queued",
            mode: { $ne: "live" },
          },
          {
            $set: {
              status: "running",
              startedAt: new Date(),
            },
          },
          { returnDocument: "after", session },
        );

        if (!run) {
          return null;
        }

        const campaign = await Campaign.findOne({
          _id: run.campaign,
          organization: run.organization,
          status: "running",
        }).session(session);

        if (!campaign) {
          throw new Error("Campaign is not available for this run");
        }

        const result = await CampaignRunRecipient.updateMany(
          {
            campaignRun: run._id,
            organization: run.organization,
            status: "pending",
          },
          {
            $set: {
              status: "simulated",
              failureReason: "",
            },
          },
          { session },
        );

        const count = result.modifiedCount;

        await CampaignRun.updateOne(
          { _id: run._id, status: "running" },
          {
            $set: {
              status: "completed",
              completedAt: new Date(),
              simulatedCount: count,
              sentCount: 0,
              deliveredCount: 0,
              readCount: 0,
              failedCount: 0,
            },
          },
          { session },
        );

        await Campaign.updateOne(
          {
            _id: campaign._id,
            organization: campaign.organization,
            status: "running",
          },
          {
            $set: {
              status: "completed",
              completedAt: new Date(),
              sentCount: 0,
              deliveredCount: 0,
              readCount: 0,
              failedCount: 0,
            },
          },
          { session },
        );

        return count;
      },
    );

    console.log("[CAMPAIGN DRY RUN COMPLETED]", {
      runId,
      simulatedCount,
      messageSendingDisabled: true,
    });

    return;
  }

  // Live runs require explicit server-side authorization.
  if (process.env.CAMPAIGN_DRY_RUN !== "false") {
    throw new Error("Live campaign sending is disabled by CAMPAIGN_DRY_RUN.");
  }

  // 2. Atomically claim the run.
  const run = await CampaignRun.findOneAndUpdate(
    {
      _id: runId,
      status: "queued",
    },
    {
      $set: {
        status: "running",
        startedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );

  if (!run) {
    throw new Error("Campaign run not found or already processing");
  }

  console.log("[CAMPAIGN RUN STARTED]", {
    runId: run.id,
    runNumber: run.runNumber,
  });

  // 3. Validate campaign configuration.
  const campaign = await Campaign.findOne({
    _id: run.campaign,
    organization: run.organization,
    status: "running",
  });

  if (!campaign) {
    console.error("[CAMPAIGN CONFIGURATION ERROR]", {
      runId: run.id,
      reason: "Campaign missing, inactive or organization mismatch",
    });

    // Leave the run in running for manual investigation.
    // No recipient has been sent at this point.
    return;
  }
  // This service handles official Meta Cloud API campaigns only.
  // QR sessions must use a separate, explicitly authorized sending flow.
  if (campaign.senderType === "qr-session" || !campaign.whatsAppAccount) {
    const reason = "This campaign requires the Cloud API sender.";

    await CampaignRun.updateOne(
      { _id: run._id, status: "running" },
      {
        $set: {
          status: "failed",
          completedAt: new Date(),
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
          status: "failed",
          completedAt: new Date(),
          lastError: reason,
        },
      },
    );

    return;
  }

  const cloudAccountId = campaign.whatsAppAccount.toString();

  // Validate and capture the approved template once before sending.
  let templateText: string;
  try {
    templateText = await validateCampaignTemplate({
      organizationId: run.organization.toString(),
      accountId: cloudAccountId,
      templateName: campaign.templateName,
      languageCode: campaign.languageCode,
      templateVariables: campaign.templateVariables ?? [],
      headerTextVariables: campaign.headerTextVariables ?? [],
      headerImageUrl: campaign.headerImageUrl ?? "",
    });

    console.log("[CAMPAIGN TEMPLATE VALIDATED]", {
      runId: run.id,
      templateName: campaign.templateName,
    });
  } catch (error) {
    const reason = getErrorMessage(error);

    console.error("[CAMPAIGN TEMPLATE VALIDATION FAILED]", {
      runId: run.id,
      reason,
    });

    // Stop this run without contacting Meta's message-sending API.
    await CampaignRun.updateOne(
      { _id: run._id, status: "running" },
      {
        $set: {
          status: "failed",
          completedAt: new Date(),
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
          status: "failed",
          completedAt: new Date(),
          lastError: reason,
        },
      },
    );

    return;
  }

  const recipients = await CampaignRunRecipient.find({
    campaignRun: run._id,
    status: "pending",
  }).sort({ createdAt: 1 });

  console.log("[CAMPAIGN RECIPIENTS READY]", {
    runId: run.id,
    total: recipients.length,
  });

  // 4. Process recipients sequentially.
  for (const recipient of recipients) {
    // Never send to recipients without recorded consent.
    // Consent was validated when the run was created.
    // Revocations must also be checked before live sending.

    const suppressed = await WhatsAppSuppression.exists({
      organization: run.organization,
      phoneNumber: recipient.phoneNumber,
    });

    // CENTRAL CONTACT ELIGIBILITY CHECK
    const eligibility = await checkContactEligibility(
      run.organization.toString(),
      recipient.phoneNumber,
    );

    if (suppressed || !eligibility.eligible) {
      await CampaignRunRecipient.updateOne(
        {
          _id: recipient._id,
          campaignRun: run._id,
          status: "pending",
        },
        {
          $set: {
            status: "skipped",
            failureReason: suppressed
              ? "RECIPIENT_OPTED_OUT"
              : eligibility.reason,
          },
        },
      );

      console.log("[RECIPIENT SKIPPED - NOT ELIGIBLE]", {
        runId: run.id,
        recipientId: recipient.id,
      });

      continue;
    }

    let claimed;

    // CAMPAIGN CONSENT SYNCHRONIZATION
    await synchronizeCampaignConsent(
      String(run.organization),
      String(campaign._id),
      String(recipient.recipient),
      recipient.phoneNumber,
    );

    const consent = await CampaignRecipient.findOne({
      _id: recipient.recipient,
      organization: run.organization,
      campaign: campaign._id,
      optedIn: true,
      optedInAt: { $ne: null, $lte: new Date() },
      optInSource: { $exists: true, $nin: ["", null] },
    });

    if (!consent || consent.phoneNumber !== recipient.phoneNumber) {
      await CampaignRunRecipient.updateOne(
        {
          _id: recipient._id,
          status: "pending",
        },
        {
          $set: {
            status: "skipped",
            failureReason: "CAMPAIGN_CONSENT_NOT_VALID",
          },
        },
      );

      console.log("[RECIPIENT SKIPPED - NO VALID CONSENT]", {
        recipientId: recipient.id,
      });

      continue;
    }

    try {
      const session = await mongoose.startSession();

      let message: IWhatsAppMessage | null = null;

      try {
        await session.withTransaction(async () => {
          claimed = await CampaignRunRecipient.findOneAndUpdate(
            {
              _id: recipient._id,
              campaignRun: run._id,
              organization: run.organization,
              status: "pending",
            },
            {
              $set: {
                status: "sending",
              },
            },
            {
              returnDocument: "after",
              session,
            },
          );

          if (!claimed) {
            return;
          }

          const created = await WhatsAppMessage.create(
            [
              {
                organization: run.organization,
                whatsAppAccount: campaign.whatsAppAccount,
                campaign: campaign._id,
                campaignRun: run._id,
                campaignRunRecipient: claimed._id,
                recipient: claimed.phoneNumber,
                templateName: campaign.templateName,
                templateLanguage: campaign.languageCode,
                textBody: templateText,
                status: "queued",
              },
            ],
            { session },
          );

          message = created[0];

          if (!message) {
            throw new Error("WhatsApp message creation failed.");
          }
        });
      } finally {
        await session.endSession();
      }

      if (!claimed || !message) {
        continue;
      }

      const claimedRecipient =
        claimed as import("../models/CampaignRunRecipient").ICampaignRunRecipient;

      const createdMessage = message as IWhatsAppMessage;

      // 6. Atomically claim the message.
      const sendingMessage = await WhatsAppMessage.findOneAndUpdate(
        {
          _id: createdMessage._id,
          status: "queued",
        },
        {
          $set: {
            status: "sending",
            statusUpdatedAt: new Date(),
          },
        },
        { returnDocument: "after" },
      );

      if (!sendingMessage) {
        console.warn("[MESSAGE ALREADY CLAIMED]", {
          recipientId: claimedRecipient._id.toString(),
          messageId: createdMessage._id.toString(),
        });

        continue;
      }

      console.log("[WHATSAPP SEND STARTED]", {
        runId: run.id,
        recipientId: claimedRecipient._id.toString(),
        messageId: sendingMessage.id,
      });

      // 7. Call Meta only after the durable sending claim.
      // Never automatically retry an ambiguous outcome.
      let metaMessageId: string;

      try {
        const latestConsent = await CampaignRecipient.exists({
          _id: claimedRecipient.recipient,
          organization: run.organization,
          campaign: campaign._id,
          phoneNumber: claimedRecipient.phoneNumber,
          optedIn: true,
          optedInAt: { $ne: null, $lte: new Date() },
          optInSource: { $exists: true, $nin: ["", null] },
        });

        const latestSuppression = await WhatsAppSuppression.exists({
          organization: run.organization,
          phoneNumber: claimedRecipient.phoneNumber,
        });

        const latestMasterConsent = await Contact.exists({
          organization: run.organization,
          phoneNumber: claimedRecipient.phoneNumber,
          optedIn: true,
          isActive: true,
          optedInAt: { $ne: null, $lte: new Date() },
          optInSource: { $exists: true, $nin: ["", null] },
        });

        const latestEligibility = await checkContactEligibility(
          run.organization.toString(),
          claimedRecipient.phoneNumber,
        );

        if (
          !latestConsent ||
          !latestMasterConsent ||
          latestSuppression ||
          !latestEligibility.eligible
        ) {
          const skipReason = latestSuppression
            ? "RECIPIENT_OPTED_OUT"
            : !latestEligibility.eligible
              ? latestEligibility.reason
              : !latestConsent
                ? "CAMPAIGN_CONSENT_NOT_VALID"
                : "MASTER_CONTACT_CONSENT_NOT_VALID";
          await WhatsAppMessage.updateOne(
            { _id: sendingMessage._id, status: "sending" },
            {
              $set: {
                status: "failed",
                failureReason: skipReason,
                statusUpdatedAt: new Date(),
              },
            },
          );

          await CampaignRunRecipient.updateOne(
            { _id: claimedRecipient._id, status: "sending" },
            { $set: { status: "skipped", failureReason: skipReason } },
          );

          console.log("[SEND SKIPPED - CONSENT RECHECK]", {
            recipientId: claimedRecipient._id.toString(),
          });

          continue;
        }
        metaMessageId = await sendWhatsAppTemplate({
          accountId: cloudAccountId,
          organizationId: run.organization.toString(),
          recipient: claimedRecipient.phoneNumber,
          templateName: campaign.templateName,
          languageCode: campaign.languageCode,
          templateVariables: campaign.templateVariables ?? [],
          headerTextVariables: campaign.headerTextVariables ?? [],
          headerImageUrl: campaign.headerImageUrl ?? "",
        });
      } catch (error) {
        const errorMessage = getErrorMessage(error);

        if (
          error instanceof WhatsAppSendError &&
          error.outcome === "rejected"
        ) {
          await WhatsAppMessage.updateOne(
            {
              _id: sendingMessage._id,
              status: "sending",
            },
            {
              $set: {
                status: "failed",
                failureReason: errorMessage,
                statusUpdatedAt: new Date(),
              },
            },
          );

          await CampaignRunRecipient.updateOne(
            {
              _id: claimedRecipient._id,
              status: "sending",
            },
            {
              $set: {
                status: "failed",
                failureReason: errorMessage,
              },
            },
          );

          console.error("[WHATSAPP SEND REJECTED]", {
            runId: run.id,
            recipientId: claimedRecipient._id.toString(),
            error: errorMessage,
            httpStatus: error.httpStatus,
            metaErrorCode: error.metaErrorCode,
            metaErrorSubcode: error.metaErrorSubcode,
            metaFbtraceId: error.metaFbtraceId,
            metaErrorDataKeys: error.metaErrorData
              ? Object.keys(error.metaErrorData)
              : [],
            outcome: error.outcome,
          });

          continue;
        }

        // Unknown outcomes must not be retried automatically.
        console.error("[WHATSAPP OUTCOME UNCERTAIN]", {
          runId: run.id,
          recipientId: claimedRecipient._id.toString(),
          error: errorMessage,
        });

        // Keep records in "sending" for reconciliation.
        continue;
      }

      // 8. Persist Meta's acknowledgement.
      // A successful API response means accepted,
      // not necessarily delivered to the recipient.
      await WhatsAppMessage.updateOne(
        {
          _id: sendingMessage._id,
          status: "sending",
        },
        {
          $set: {
            status: "sent",
            metaMessageId,
            statusUpdatedAt: new Date(),
          },
        },
      );

      await CampaignRunRecipient.updateOne(
        {
          _id: claimedRecipient._id,
          status: "sending",
        },
        {
          $set: {
            status: "sent",
            metaMessageId,
            sentAt: new Date(),
          },
        },
      );

      console.log("[WHATSAPP ACCEPTED BY META]", {
        runId: run.id,
        recipientId: claimedRecipient._id.toString(),
        metaMessageId,
      });
    } catch (error) {
      console.error("[RECIPIENT PROCESSING ERROR]", {
        runId: run.id,
        recipientId: recipient.id,
        error: getErrorMessage(error),
      });

      // Do not reset "sending" to "pending".
      // A send may already have occurred.
      // Requires reconciliation before retry.
    }
  }

  // 9. Recalculate accepted message count from recipient
  // records rather than incrementing during sending.
  const [sentCount, deliveredCount, readCount, failedCount] = await Promise.all(
    [
      CampaignRunRecipient.countDocuments({
        campaignRun: run._id,
        status: { $in: ["sent", "delivered", "read"] },
      }),
      CampaignRunRecipient.countDocuments({
        campaignRun: run._id,
        status: "delivered",
      }),
      CampaignRunRecipient.countDocuments({
        campaignRun: run._id,
        status: "read",
      }),
      CampaignRunRecipient.countDocuments({
        campaignRun: run._id,
        status: "failed",
      }),
    ],
  );

  await CampaignRun.updateOne(
    { _id: run._id, status: "running" },
    {
      $set: {
        sentCount,
        deliveredCount,
        readCount,
        failedCount,
      },
    },
  );

  // 10. Do not complete with unresolved recipients.
  const pendingCount = await CampaignRunRecipient.countDocuments({
    campaignRun: run._id,
    status: {
      $in: ["pending", "queued", "sending"],
    },
  });

  if (pendingCount > 0) {
    console.warn("[CAMPAIGN RUN AWAITING RECONCILIATION]", {
      runId: run.id,
      pendingCount,
      sentCount,
    });

    return;
  }

  // 11. Complete only after all recipients are resolved.
  const completed = await CampaignRun.findOneAndUpdate(
    {
      _id: run._id,
      status: "running",
    },
    {
      $set: {
        status: "completed",
        completedAt: new Date(),
        sentCount,
      },
    },
    { returnDocument: "after" },
  );

  if (completed) {
    console.log("[CAMPAIGN RUN COMPLETED]", {
      runId: run.id,
      sentCount,
      deliveredCount,
      readCount,
      failedCount,
    });

    // Complete the parent campaign only when no other
    // runs are queued or running.
    const activeRuns = await CampaignRun.countDocuments({
      campaign: run.campaign,
      organization: run.organization,
      status: { $in: ["queued", "running"] },
    });

    if (activeRuns === 0) {
      const campaignUpdate = await Campaign.updateOne(
        {
          _id: run.campaign,
          organization: run.organization,
          status: "running",
        },
        {
          $set: {
            status: "completed",
            completedAt: new Date(),
            sentCount,
            deliveredCount,
            readCount,
            failedCount,
            lastError: "",
          },
        },
      );

      console.log("[PARENT CAMPAIGN FINALIZED]", {
        campaignId: run.campaign.toString(),
        updated: campaignUpdate.modifiedCount,
      });
    } else {
      console.log("[CAMPAIGN STILL HAS ACTIVE RUNS]", {
        campaignId: run.campaign.toString(),
        activeRuns,
      });
    }
  }
}
