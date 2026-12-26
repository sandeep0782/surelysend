
import type { ClientSession, Types } from "mongoose";
import { Organization } from "../models/Organization.js";
import { EmailSender } from "../models/EmailCampaignModels.js";
import { OrganizationEmailSettings } from "../models/OrganizationEmailSettings.js";

import { emailEncryptionConfigured } from "./emailCredentialService.js";
import { emailUnsubscribeConfigured } from "./emailUnsubscribeService.js";
import { EmailCampaignExecutionError } from "./emailCampaignExecutionService.js";

export function globalEmailLiveAvailable() {
  return (
    process.env.EMAIL_CAMPAIGN_LIVE_ENABLED === "true" &&
    process.env.EMAIL_CAMPAIGN_WORKER_ENABLED !== "false" &&
    emailEncryptionConfigured() &&
    emailUnsubscribeConfigured()
  );
}

export async function requireLiveEmailConfiguration(
  organization: Types.ObjectId,
  senderId: unknown,
  session?: ClientSession
) {
  if (!globalEmailLiveAvailable()) {
    throw new EmailCampaignExecutionError(
      403, "Live email delivery is disabled on the server."
    );
  }

  if (!senderId) {
    throw new EmailCampaignExecutionError(400, "Select a verified email sender.");
  }

  if (!await Organization.exists({
    _id: organization,
    status: "active",
  }).session(session ?? null)) {
    throw new EmailCampaignExecutionError(403, "Organization is unavailable.");
  }

  const settings = await OrganizationEmailSettings.findOne({
    organization,
    liveSendingEnabled: true,
    connectionStatus: "verified",
  }).select("+smtpPasswordEncrypted").session(session ?? null).lean();

  if (!settings?.smtpPasswordEncrypted) {
    throw new EmailCampaignExecutionError(
      403, "Enable verified SMTP delivery in organization settings."
    );
  }

  const sender = await EmailSender.findOne({
    _id: senderId,
    organization,
    provider: "smtp",
    fromEmail: settings.smtpUsername.trim().toLowerCase(),
    verificationStatus: "verified",
    verifiedSettingsRevision: settings.revision,
    enabled: true,
  }).session(session ?? null).lean();

  if (!sender) {
    throw new EmailCampaignExecutionError(
      403, "The selected sender is not verified for the current SMTP configuration."
    );
  }

  return { settings, sender };
}
