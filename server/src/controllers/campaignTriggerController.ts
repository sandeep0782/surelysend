import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";

import Campaign from "../models/Campaign";
import WhatsAppAccount from "../models/WhatsAppAccount";
import CampaignRun from "../models/CampaignRun";
import CampaignRecipient from "../models/CampaignRecipient";
import CampaignRunRecipient from "../models/CampaignRunRecipient";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import { getRequiredOrganizationQrSettings } from "../services/organizationQrSettingsService";
import { getAuthorizedQrTestPhone } from "../services/qrAuthorizedTestService";

export async function getAdminCloudCampaignExecutionPreview(
  req: Request,
  res: Response,
) {
  if (req.authUser?.role !== "super-admin") {
    return res.status(403).json({
      success: false,
      message: "Campaign execution permission required",
    });
  }

  const id = String(req.params.id);

  if (!Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid campaign ID",
    });
  }

  try {
    const campaign = await Campaign.findOne({
      _id: id,
      senderType: { $in: ["cloud-api", null] },
    }).lean();

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Cloud campaign not found",
      });
    }

    const account = campaign.whatsAppAccount
      ? await WhatsAppAccount.exists({
          _id: campaign.whatsAppAccount,
          organization: campaign.organization,
          isActive: true,
          status: "connected",
        })
      : null;

    return res.json({
      success: true,
      preview: {
        mode: process.env.CAMPAIGN_DRY_RUN === "false"
          ? "live"
          : "dry_run",
        canStart: Boolean(account) &&
          ["draft", "completed", "failed"].includes(campaign.status),
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to check campaign execution mode",
    });
  }
}

export async function triggerCampaign(req: Request, res: Response) {
  const campaignId = String(req.params.id);
  const authUser = req.authUser;

  if (!authUser) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  if (!Types.ObjectId.isValid(campaignId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid campaign ID",
    });
  }

  if (![
    "super-admin",
    "organization-admin",
    "campaign-manager",
    "viewer",
  ].includes(authUser.role)) {
    return res.status(403).json({
      success: false,
      message: "Campaign execution permission required",
    });
  }

  const isOrganizationUser = [
    "organization-admin",
    "campaign-manager",
    "viewer",
  ].includes(authUser.role);

  if (
    isOrganizationUser &&
    (!authUser.organizationId ||
      !["organization-admin", "campaign-manager"].includes(authUser.role))
  ) {
    return res.status(403).json({
      success: false,
      message: "Campaign execution permission required",
    });
  }

  const organizationTriggerScope = isOrganizationUser
    ? {
        organization: authUser.organizationId,
      }
    : {};

  try {
    const result = await mongoose.connection.transaction(async (session) => {
      const campaign = await Campaign.findOneAndUpdate(
        {
          _id: campaignId,
          ...organizationTriggerScope,
          $or: [
            {
              senderType: { $in: ["cloud-api", null] },
              whatsAppAccount: { $exists: true, $ne: null },
            },
            {
              senderType: "qr-session",
              whatsAppQrConnection: { $exists: true, $ne: null },
            },
          ],
          status: { $in: ["draft", "completed", "failed"] },
        },
        {
          $set: {
            status: "running",
            startedAt: new Date(),
            completedAt: null,
            lastError: "",
          },
        },
        { returnDocument: "after", session },
      );

      if (!campaign) {
        return null;
      }

      if (campaign.senderType !== "qr-session") {
        const account = await WhatsAppAccount.findOne({
          _id: campaign.whatsAppAccount,
          organization: campaign.organization,
          isActive: true,
          status: "connected",
        }).session(session).lean();

        if (!account) {
          throw new Error("CAMPAIGN_SENDER_UNAVAILABLE");
        }
      }

      if (isOrganizationUser || campaign.senderType !== "qr-session") {
        const expectedMode = req.body?.expectedMode;

        console.log("[CAMPAIGN MODE CHECK]", {
          campaignId,
          expectedMode,
          senderType: campaign.senderType,
          qrLiveEnabled: process.env.QR_CAMPAIGN_LIVE_ENABLED === "true",
          cloudLiveEnabled: process.env.CAMPAIGN_DRY_RUN === "false",
        });
        if (expectedMode !== "live" && expectedMode !== "dry_run") {
          throw new Error("EXECUTION_MODE_CONFIRMATION_REQUIRED");
        }

        const actualMode =
          campaign.senderType === "qr-session"
            ? process.env.QR_CAMPAIGN_LIVE_ENABLED === "true"
              ? "live"
              : "dry_run"
            : process.env.CAMPAIGN_DRY_RUN === "false"
              ? "live"
              : "dry_run";

        if (expectedMode !== actualMode) {
          throw new Error("EXECUTION_MODE_CHANGED");
        }
      }

      const recipients = await CampaignRecipient.find({
        campaign: campaign._id,
        organization: campaign.organization,
        optedIn: true,
        optedInAt: { $type: "date", $lte: new Date() },
        optInSource: { $type: "string", $regex: /\S/, $nin: ["admin_verified_existing_consent"] },
      })
        .session(session)
        .lean();

      // Check current Master Contacts consent and suppression.
      const phoneNumbers = recipients.map((r) => r.phoneNumber);

      const contacts = await Contact.find({
          organization: campaign.organization,
          phoneNumber: { $in: phoneNumbers },
          optedIn: true,
          isActive: true,
          subscriptionEnabled: { $ne: false },
          optedOutAt: null,
          optedInAt: { $type: "date", $lte: new Date() },
          consentStatus: "opted_in",
          optInSource: { $type: "string", $regex: /\S/, $nin: ["admin_verified_existing_consent"] },
        })
          .session(session)
          .lean();

      const suppressions = await WhatsAppSuppression.find({
          organization: campaign.organization,
          phoneNumber: { $in: phoneNumbers },
        })
          .session(session)
          .lean();

      const allowedNumbers = new Set(
        contacts.map((contact) => contact.phoneNumber),
      );

      const suppressedNumbers = new Set(
        suppressions.map((item) => item.phoneNumber),
      );

      const eligibleRecipients = recipients.filter(
        (recipient) =>
          allowedNumbers.has(recipient.phoneNumber) &&
          !suppressedNumbers.has(recipient.phoneNumber),
      );

      if (eligibleRecipients.length === 0) {
        throw new Error("NO_RECIPIENTS");
      }

      const qrLiveEnabled =
        campaign.senderType === "qr-session" &&
        process.env.QR_CAMPAIGN_LIVE_ENABLED === "true";


      let executionRecipients = eligibleRecipients;

      if (qrLiveEnabled) {
        const qrSettings = await getRequiredOrganizationQrSettings(
          String(campaign.organization),
        );

        if (qrSettings.maxRecipientsPerCampaign < 100) {
          throw new Error("QR_LIVE_TEST_NOT_AUTHORIZED");
        }

        const db = mongoose.connection.db;
        if (!db) throw new Error("Database unavailable");

        const authorization = await db
          .collection("qrproductionauthorizations")
          .findOne({
            organization: campaign.organization,
            campaign: campaign._id,
          });

        if (!authorization || !Array.isArray(authorization.authorizedContacts)) {
          throw new Error("QR_LIVE_TEST_NOT_AUTHORIZED");
        }

        const authorizedIds = new Set(
          authorization.authorizedContacts.map(String),
        );

        const authorizedPhones = new Set(
          contacts
            .filter((contact) => authorizedIds.has(String(contact._id)))
            .map((contact) => contact.phoneNumber.replace(/\\D/g, "")),
        );

        const seen = new Set<string>();

        executionRecipients = eligibleRecipients.filter((recipient) => {
          const phone = recipient.phoneNumber.replace(/\\D/g, "");
          if (!authorizedPhones.has(phone) || seen.has(phone)) return false;
          seen.add(phone);
          return true;
        }).slice(0, 100);

        if (executionRecipients.length !== 100) {
          throw new Error("QR_LIVE_TEST_NOT_AUTHORIZED");
        }
      }

      const latestRun = await CampaignRun.findOne({
        campaign: campaign._id,
      })
        .sort({ runNumber: -1 })
        .session(session);

      const runNumber = (latestRun?.runNumber ?? 0) + 1;

      const [run] = await CampaignRun.create(
        [
          {
            organization: campaign.organization,
            campaign: campaign._id,
            runNumber,
            status: "queued",
            mode:
              campaign.senderType === "qr-session"
                ? qrLiveEnabled
                  ? "live"
                  : "dry_run"
                : process.env.CAMPAIGN_DRY_RUN === "false"
                  ? "live"
                  : "dry_run",
            totalRecipients: executionRecipients.length,
            triggeredBy: new Types.ObjectId(authUser.id),
          },
        ],
        { session },
      );

      await CampaignRunRecipient.insertMany(
        executionRecipients.map((recipient) => ({
          organization: campaign.organization,
          campaign: campaign._id,
          campaignRun: run._id,
          recipient: recipient._id,
          phoneNumber: recipient.phoneNumber,
          name: recipient.name ?? "",
          status: "pending",
        })),
        { session },
      );

      return {
        runId: run._id,
        runNumber,
        totalRecipients: executionRecipients.length,
      };
    });

    if (!result) {
      const campaign = await Campaign.findOne(
        isOrganizationUser
          ? { _id: campaignId, organization: authUser.organizationId }
          : { _id: campaignId },
      )
        .select("senderType")
        .lean();

      if (campaign?.senderType === "qr-session") {
        return res.status(400).json({
          success: false,
          message: "QR campaign unavailable or already running.",
        });
      }

      return res.status(409).json({
        success: false,
        message: "Campaign unavailable or already running",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Campaign run created. No messages sent yet.",
      ...result,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "QR_LIVE_TEST_NOT_AUTHORIZED"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Live QR test must follow the configured recipient limit and include the authorized opted-in test phone.",
      });
    }

    if (
      error instanceof Error &&
      [
        "EXECUTION_MODE_CONFIRMATION_REQUIRED",
        "EXECUTION_MODE_CHANGED",
      ].includes(error.message)
    ) {
      return res.status(409).json({
        success: false,
        message:
          "Campaign execution mode changed or was not confirmed. Refresh and confirm again.",
      });
    }

    if (
      error instanceof Error &&
      error.message === "CAMPAIGN_SENDER_UNAVAILABLE"
    ) {
      return res.status(409).json({
        success: false,
        message: "Campaign sender account unavailable",
      });
    }

    if (error instanceof Error && error.message === "NO_RECIPIENTS") {
      return res.status(400).json({
        success: false,
        message: "No consented recipients found",
      });
    }

    console.error("[TRIGGER CAMPAIGN ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to trigger campaign",
    });
  }
}
