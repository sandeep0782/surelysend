import { globalEmailLiveAvailable } from "../services/emailLiveConfiguration.js";
import mongoose from "mongoose";
import { EmailSender } from "../models/EmailCampaignModels.js";

import {
  sendOrganizationSmtpTest,
  SmtpTestUncertainError,
} from "../services/emailSmtpService.js";

import {
  verifyOrganizationSmtp,
  SmtpConnectionError,
} from "../services/emailSmtpService.js";

import { Types } from "mongoose";
import { z } from "zod";
import type { Request, Response } from "express";

import { Organization } from "../models/Organization.js";

import {
  OrganizationEmailSettings,
  DEFAULT_ORGANIZATION_EMAIL_SETTINGS,
} from "../models/OrganizationEmailSettings.js";

import {
  emailEncryptionConfigured,
  encryptEmailCredential,
} from "../services/emailCredentialService.js";

import { logActivity } from "../services/activityLogService.js";
import { Router } from "express";
import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware.js";
import {
  PlatformSettings,
  DEFAULT_PLATFORM_SETTINGS,
  DEFAULT_QR_CAMPAIGN_SETTINGS,
} from "../models/PlatformSettings.js";

import {
  isValidQrCampaignSetting,
} from "../services/qrCampaignSettingsBounds.js";

const router = Router();

router.use(authenticateUser, requireSuperAdmin);

const timezones = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "Europe/London",
  "Asia/Dubai",
  "Asia/Singapore",
];

const languages = ["English", "Hindi"];
const dateFormats = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"];

router.get("/qr-campaign", async (_req, res) => {
  try {
    const doc = await PlatformSettings.findById("global").lean() as
      | { qrCampaignSettings?: Partial<typeof DEFAULT_QR_CAMPAIGN_SETTINGS> }
      | null;

    res.json({
      success: true,
      settings: {
        ...DEFAULT_QR_CAMPAIGN_SETTINGS,
        ...(doc?.qrCampaignSettings ?? {}),
      },
    });
  } catch {
    res.status(500).json({
      success: false,
      message: "Unable to load QR campaign settings",
    });
  }
});

router.patch("/qr-campaign", async (req, res) => {
  try {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        success: false, message: "Invalid settings",
      });
    }

    const keys = [
      "maxRecipientsPerCampaign",
      "sendIntervalSeconds",
      "maxRecipientsPerDay",
    ];

    if (Object.keys(body).length !== 3 ||
        Object.keys(body).some(k => !keys.includes(k)) ||
        !isValidQrCampaignSetting(
          "maxRecipientsPerCampaign", body.maxRecipientsPerCampaign
        ) ||
        !isValidQrCampaignSetting(
          "sendIntervalSeconds", body.sendIntervalSeconds
        ) ||
        !isValidQrCampaignSetting(
          "maxRecipientsPerDay", body.maxRecipientsPerDay
        )) {
      return res.status(400).json({
        success: false,
        message: "Invalid QR campaign settings. Enter values within the permitted configuration ranges.",
      });
    }

    const settings = {
      maxRecipientsPerCampaign: body.maxRecipientsPerCampaign,
      sendIntervalSeconds: body.sendIntervalSeconds,
      maxRecipientsPerDay: body.maxRecipientsPerDay,
    };

    await PlatformSettings.findOneAndUpdate(
      { _id: "global" },
      {
        $set: {
          "qrCampaignSettings.maxRecipientsPerCampaign": settings.maxRecipientsPerCampaign,
          "qrCampaignSettings.sendIntervalSeconds": settings.sendIntervalSeconds,
          "qrCampaignSettings.maxRecipientsPerDay": settings.maxRecipientsPerDay,
        },
        $setOnInsert: DEFAULT_PLATFORM_SETTINGS,
      },
      { upsert: true, runValidators: true },
    );

    if (req.authUser?.id) {
      await logActivity({
        actorId: req.authUser.id,
        action: "settings.updated",
        resourceType: "platform-settings",
        resourceId: "global",
        description: "Updated QR campaign settings (configuration only)",
        changes: { qrCampaignSettings: settings },
      });
    }

    return res.json({ success: true, settings });
  } catch (error) {
    console.error("[QR SETTINGS ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to save QR campaign settings",
    });
  }
});

router.get("/", async (_req, res) => {
  try {
    const settings = await PlatformSettings.findById("global").lean();

    res.json({
      success: true,
      settings: settings || DEFAULT_PLATFORM_SETTINGS,
    });
  } catch {
    res.status(500).json({
      success: false,
      message: "Unable to load settings",
    });
  }
});

router.patch("/", async (req, res) => {
  try {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({
        success: false,
        message: "Invalid request body",
      });
      return;
    }

    const allowedKeys = [
      "platformName",
      "timezone",
      "language",
      "dateFormat",
    ];

    const keys = Object.keys(body);

    if (
      keys.length === 0 ||
      keys.some((key) => !allowedKeys.includes(key))
    ) {
      res.status(400).json({
        success: false,
        message: "Unsupported settings fields",
      });
      return;
    }

    const updates: Record<string, string> = {};

    for (const key of keys) {
      if (typeof body[key] !== "string") {
        res.status(400).json({
          success: false,
          message: `Invalid ${key}`,
        });
        return;
      }

      updates[key] = body[key].trim();
    }

    if (
      (updates.platformName !== undefined &&
        (updates.platformName.length < 2 ||
          updates.platformName.length > 100)) ||
      (updates.timezone !== undefined &&
        !timezones.includes(updates.timezone)) ||
      (updates.language !== undefined &&
        !languages.includes(updates.language)) ||
      (updates.dateFormat !== undefined &&
        !dateFormats.includes(updates.dateFormat))
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid settings values",
      });
      return;
    }

    const existing = await PlatformSettings.findById("global");

    const settings = existing
      ? await PlatformSettings.findByIdAndUpdate(
          "global",
          { $set: updates },
          { new: true, runValidators: true },
        )
      : await PlatformSettings.findOneAndUpdate(
          { _id: "global" },
          { $set: { ...DEFAULT_PLATFORM_SETTINGS, ...updates } },
          { new: true, upsert: true, runValidators: true },
        );

    const previous = existing
      ? {
          platformName: existing.platformName,
          timezone: existing.timezone,
          language: existing.language,
          dateFormat: existing.dateFormat,
        }
      : DEFAULT_PLATFORM_SETTINGS;

    const changes: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(updates)) {
      const oldValue = previous[key as keyof typeof previous];

      if (oldValue !== value) {
        changes[key] = { from: oldValue, to: value };
      }
    }

    if (Object.keys(changes).length > 0 && req.authUser?.id) {
      await logActivity({
        actorId: req.authUser.id,
        action: "settings.updated",
        resourceType: "platform-settings",
        resourceId: "global",
        description: "Updated general platform settings",
        changes,
      });
    }

    res.json({
      success: true,
      message: "Settings saved successfully",
      settings,
    });
  } catch {
    res.status(500).json({
      success: false,
      message: "Unable to save settings",
    });
  }
});


class EmailSettingsError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const organizationEmailSettingsSchema = z.object({
  liveSendingEnabled: z.boolean().optional(),
  smtpHost: z.string().trim().toLowerCase()
    .max(253)
    .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/),

  smtpPort: z.union([z.literal(465), z.literal(587)]),
  smtpSecurity: z.enum(["tls", "starttls"]),

  smtpUsername: z.string().trim().email().max(254),

  fromName: z.string().trim().min(2).max(150)
    .regex(/^[^\r\n]+$/),

  password: z.string().max(1024).optional(),
  clearPassword: z.boolean().default(false),

  replyTo: z.union([
    z.literal(""),
    z.string().trim().toLowerCase().email().max(254),
  ]),

  dailySendLimit: z.number().int().min(1).max(10000),
  hourlySendLimit: z.number().int().min(1).max(1000),
  sendIntervalSeconds: z.number().int().min(1).max(3600),
  revision: z.number().int().nonnegative(),
}).strict();


async function publicEmailSettings(
  doc: any,
  org: Types.ObjectId,
  suppliedSender?: any
) {
  const defaults = DEFAULT_ORGANIZATION_EMAIL_SETTINGS;

  const username = String(doc?.smtpUsername || "").trim().toLowerCase();

  const sender = suppliedSender || (
    username
      ? await EmailSender.findOne({
          organization: org,
          fromEmail: username,
          provider: "smtp",
        }).select(
          "_id name fromName verificationStatus verifiedSettingsRevision"
        ).lean()
      : null
  );

  const organization = sender
    ? null
    : await Organization.findById(org).select("name").lean();

  const fromName = String(
    sender?.fromName ||
    sender?.name ||
    organization?.name ||
    ""
  ).replace(/[\r\n]/g, " ").trim().slice(0, 150);

  const senderVerified =
    doc?.connectionStatus === "verified" &&
    sender?.verificationStatus === "verified" &&
    sender?.verifiedSettingsRevision === doc?.revision;

  return {
    provider: "smtp",
    smtpHost: doc?.smtpHost ?? defaults.smtpHost,
    smtpPort: doc?.smtpPort ?? defaults.smtpPort,
    smtpSecurity: doc?.smtpSecurity ?? defaults.smtpSecurity,
    smtpUsername: doc?.smtpUsername ?? defaults.smtpUsername,

    fromName,
    senderId: sender?._id ? String(sender._id) : null,
    senderVerificationStatus: senderVerified ? "verified" : "pending",

    replyTo: doc?.replyTo ?? defaults.replyTo,
    dailySendLimit: doc?.dailySendLimit ?? defaults.dailySendLimit,
    hourlySendLimit: doc?.hourlySendLimit ?? defaults.hourlySendLimit,
    sendIntervalSeconds:
      doc?.sendIntervalSeconds ?? defaults.sendIntervalSeconds,

    hasPassword: Boolean(doc?.smtpPasswordEncrypted),
    encryptionConfigured: emailEncryptionConfigured(),

    liveSendingEnabled: Boolean(doc?.liveSendingEnabled),
    globalLiveAvailable: globalEmailLiveAvailable(),
    connectionStatus: doc?.connectionStatus || "unverified",
    lastVerifiedAt: doc?.lastVerifiedAt || null,
    revision: doc?.revision || 0,
  };
}

async function resolveEmailSettingsOrganization(req: Request) {
  const id = req.params.organizationId;

  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) {
    throw new EmailSettingsError(400, "Invalid organization.");
  }

  const org = new Types.ObjectId(id);

  if (!await Organization.exists({
    _id: org,
    status: "active",
  })) {
    throw new EmailSettingsError(404, "Active organization not found.");
  }

  return org;
}

function emailSettingsFailure(res: Response, error: unknown) {
  if (error instanceof EmailSettingsError) {
    res.status(error.status).json({
      success: false,
      message: error.message,
    });
    return;
  }

  if ((error as { code?: number })?.code === 11000) {
    res.status(409).json({
      success: false,
      message: "Settings changed. Refresh and try again.",
    });
    return;
  }

  res.status(500).json({
    success: false,
    message: "Unable to update organization email settings.",
  });
}

router.get("/organizations/:organizationId/email", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  try {
    const org = await resolveEmailSettingsOrganization(req);

    const settings = await OrganizationEmailSettings.findOne({
      organization: org,
    }).select("+smtpPasswordEncrypted").lean();

    res.json({
      success: true,
      data: await publicEmailSettings(settings, org),
    });
  } catch (error) {
    emailSettingsFailure(res, error);
  }
});

router.patch("/organizations/:organizationId/email", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (
      !req.is("application/json") ||
      req.get("Sec-Fetch-Site") === "cross-site"
    ) {
      throw new EmailSettingsError(
        400, "A same-origin JSON request is required."
      );
    }

    const org = await resolveEmailSettingsOrganization(req);
    const parsed = organizationEmailSettingsSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new EmailSettingsError(400, "Invalid email settings.");
    }

    const data = parsed.data;

    if (
      (data.smtpPort === 465 && data.smtpSecurity !== "tls") ||
      (data.smtpPort === 587 && data.smtpSecurity !== "starttls")
    ) {
      throw new EmailSettingsError(400, "Invalid SMTP port and encryption combination.");
    }

    if (data.hourlySendLimit > data.dailySendLimit) {
      throw new EmailSettingsError(400, "Hourly limit cannot exceed the daily limit.");
    }

    if (data.clearPassword && data.password) {
      throw new EmailSettingsError(400, "Choose either replacing or removing the password.");
    }


    const result = await mongoose.connection.transaction(async session => {
      const existing = await OrganizationEmailSettings.findOne({
        organization: org,
      }).select("+smtpPasswordEncrypted").session(session).lean();

      if ((existing?.revision || 0) !== data.revision) {
        throw new EmailSettingsError(
          409,
          "Settings changed. Refresh and try again."
        );
      }

      let secret = existing?.smtpPasswordEncrypted || "";

      const endpointChanged = Boolean(existing && (
        existing.smtpHost !== data.smtpHost ||
        existing.smtpPort !== data.smtpPort ||
        existing.smtpSecurity !== data.smtpSecurity ||
        existing.smtpUsername !== data.smtpUsername
      ));

      if (endpointChanged && secret && !data.password && !data.clearPassword) {
        throw new EmailSettingsError(
          400,
          "Enter a new password when changing SMTP connection credentials."
        );
      }

      const credentialsChanged =
        !existing ||
        endpointChanged ||
        Boolean(data.password) ||
        data.clearPassword;

      if (data.clearPassword) secret = "";

      if (data.password) {
        if (!emailEncryptionConfigured()) {
          throw new EmailSettingsError(
            503,
            "Email credential encryption must be configured on the server first."
          );
        }

        secret = encryptEmailCredential(data.password, String(org));
      }

      const connectionStatus =
        !credentialsChanged && secret
          ? existing?.connectionStatus || "unverified"
          : "unverified";

      const fromEmail = data.smtpUsername.trim().toLowerCase();

      const previousSender = await EmailSender.findOne({
        organization: org,
        fromEmail,
      }).session(session).lean();

      if (previousSender && previousSender.provider !== "smtp") {
        throw new EmailSettingsError(
          409,
          "This email address is already registered with another provider."
        );
      }

      const keepSenderVerification =
        !credentialsChanged &&
        connectionStatus === "verified" &&
        previousSender &&
        previousSender.verificationStatus === "verified" &&
        previousSender.verifiedSettingsRevision === existing?.revision;

      const enableLive =
        data.liveSendingEnabled ?? Boolean(existing?.liveSendingEnabled);

      if (
        enableLive &&
        (!globalEmailLiveAvailable() || !keepSenderVerification || !secret)
      ) {
        throw new EmailSettingsError(
          409,
          "Live sending requires verified SMTP and enabled server configuration."
        );
      }

      const updates = {
        provider: "smtp",
        smtpHost: data.smtpHost,
        smtpPort: data.smtpPort,
        smtpSecurity: data.smtpSecurity,
        smtpUsername: data.smtpUsername,
        smtpPasswordEncrypted: secret,
        replyTo: data.replyTo,
        dailySendLimit: data.dailySendLimit,
        hourlySendLimit: data.hourlySendLimit,
        sendIntervalSeconds: data.sendIntervalSeconds,

        liveSendingEnabled: enableLive,
        connectionStatus,

        lastVerifiedAt: connectionStatus === "verified"
          ? existing?.lastVerifiedAt || null
          : null,

        updatedBy: new Types.ObjectId(req.authUser!.id),
      };

      const saved = existing
        ? await OrganizationEmailSettings.findOneAndUpdate(
            {
              _id: existing._id,
              organization: org,
              revision: data.revision,
            },
            {
              $set: updates,
              $inc: { revision: 1 },
            },
            {
              session,
              returnDocument: "after",
              runValidators: true,
            }
          ).select("+smtpPasswordEncrypted")
        : (await OrganizationEmailSettings.create([{
            organization: org,
            ...updates,
            revision: 1,
          }], { session }))[0];

      if (!saved) {
        throw new EmailSettingsError(
          409,
          "Settings changed. Refresh and try again."
        );
      }

      const sender = await EmailSender.findOneAndUpdate(
        {
          organization: org,
          fromEmail,
          provider: "smtp",
        },
        {
          $set: {
            name: data.fromName,
            fromName: data.fromName,
            enabled: enableLive,

            verificationStatus: keepSenderVerification
              ? "verified"
              : "pending",

            verifiedSettingsRevision: keepSenderVerification
              ? saved.revision
              : null,

            verifiedAt: keepSenderVerification
              ? previousSender.verifiedAt || null
              : null,
          },

          $setOnInsert: {
            organization: org,
            provider: "smtp",
            fromEmail,
            createdBy: new Types.ObjectId(req.authUser!.id),
          },
        },
        {
          session,
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );

      if (!sender) {
        throw new EmailSettingsError(
          500,
          "Unable to save sender identity."
        );
      }

      return {
        settings: saved.toObject(),
        sender: sender.toObject(),
      };
    });

    res.json({
      success: true,
      data: await publicEmailSettings(result.settings, org, result.sender),
    });
  } catch (error) {
    emailSettingsFailure(res, error);
  }
});


router.post(
  "/organizations/:organizationId/email/verify",
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    try {
      if (
        !req.is("application/json") ||
        req.get("Sec-Fetch-Site") === "cross-site"
      ) {
        throw new EmailSettingsError(
          400, "A same-origin JSON request is required."
        );
      }

      const parsed = z.object({
        revision: z.number().int().nonnegative(),
        confirmed: z.literal(true),
      }).strict().safeParse(req.body);

      if (!parsed.success) {
        throw new EmailSettingsError(400, "Invalid verification request.");
      }

      const org = await resolveEmailSettingsOrganization(req);

      const settings = await OrganizationEmailSettings.findOneAndUpdate(
        {
          organization: org,
          revision: parsed.data.revision,
          smtpPasswordEncrypted: { $gt: "" },

          $or: [
            { lastVerificationAttemptAt: null },
            {
              lastVerificationAttemptAt: {
                $lte: new Date(Date.now() - 60000),
              },
            },
          ],
        },
        {
          $set: {
            lastVerificationAttemptAt: new Date(),
            connectionStatus: "unverified",
            lastVerifiedAt: null,
            liveSendingEnabled: false,
          },
        },
        { returnDocument: "after" }
      ).select("+smtpPasswordEncrypted").lean();

      if (!settings) {
        throw new EmailSettingsError(
          409,
          "Save current SMTP credentials first, or wait 60 seconds before testing again."
        );
      }

      try {
        await verifyOrganizationSmtp(settings, String(org));
      } catch (error) {
        await OrganizationEmailSettings.updateOne(
          {
            _id: settings._id,
            organization: org,
            revision: parsed.data.revision,
          },
          {
            $set: {
              connectionStatus: "failed",
              lastVerifiedAt: null,
              liveSendingEnabled: false,
            },
          }
        );

        throw new EmailSettingsError(
          502,
          error instanceof SmtpConnectionError
            ? error.message
            : "SMTP verification failed."
        );
      }

      const verified = await OrganizationEmailSettings.findOneAndUpdate(
        {
          _id: settings._id,
          organization: org,
          revision: parsed.data.revision,
        },
        {
          $set: {
            connectionStatus: "verified",
            lastVerifiedAt: new Date(),
            liveSendingEnabled: false,
          },
        },
        { returnDocument: "after" }
      ).select("+smtpPasswordEncrypted");

      if (!verified) {
        throw new EmailSettingsError(
          409,
          "Settings changed during verification. Please try again."
        );
      }

      res.json({
        success: true,
        data: await publicEmailSettings(verified, org),
      });
    } catch (error) {
      emailSettingsFailure(res, error);
    }
  }
);


router.post(
  "/organizations/:organizationId/email/test",
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    try {
      if (
        !req.is("application/json") ||
        req.get("Sec-Fetch-Site") === "cross-site"
      ) {
        throw new EmailSettingsError(
          400, "A same-origin JSON request is required."
        );
      }

      const parsed = z.object({
        senderId: z.string().regex(/^[a-f0-9]{24}$/i),
        revision: z.number().int().nonnegative(),
        confirmed: z.literal(true),
      }).strict().safeParse(req.body);

      if (!parsed.success) {
        throw new EmailSettingsError(400, "Invalid test email request.");
      }

      const org = await resolveEmailSettingsOrganization(req);

      const sender = await EmailSender.findOne({
        _id: parsed.data.senderId,
        organization: org,
        provider: "smtp",
      }).lean();

      if (!sender) {
        throw new EmailSettingsError(404, "SMTP sender not found.");
      }

      const configuration = await OrganizationEmailSettings.findOne({
        organization: org,
        connectionStatus: "verified",
        revision: parsed.data.revision,
      }).select("+smtpPasswordEncrypted").lean();

      if (!configuration?.smtpPasswordEncrypted) {
        throw new EmailSettingsError(409, "Verify the SMTP connection first.");
      }

      if (
        sender.fromEmail !== configuration.smtpUsername.trim().toLowerCase()
      ) {
        throw new EmailSettingsError(
          400,
          "Test sender email must match the authenticated SMTP username."
        );
      }

      const claimed = await OrganizationEmailSettings.findOneAndUpdate(
        {
          _id: configuration._id,
          organization: org,
          revision: configuration.revision,
          connectionStatus: "verified",
          smtpPasswordEncrypted: { $gt: "" },

          $or: [
            { lastTestAttemptAt: null },
            {
              lastTestAttemptAt: {
                $lte: new Date(Date.now() - 60000),
              },
            },
          ],
        },
        {
          $set: {
            lastTestAttemptAt: new Date(),
            lastTestStatus: "processing",
            lastTestMessageId: "",
          },
        },
        { returnDocument: "after" }
      ).select("+smtpPasswordEncrypted").lean();

      if (!claimed) {
        throw new EmailSettingsError(
          409,
          "Settings changed or a test was recently submitted. Check your mailbox and wait before retrying."
        );
      }

      const attemptFilter = {
        _id: claimed._id,
        organization: org,
        revision: claimed.revision,
        lastTestAttemptAt: claimed.lastTestAttemptAt,
      };

      let result: Awaited<ReturnType<typeof sendOrganizationSmtpTest>>;

      try {
        result = await sendOrganizationSmtpTest(
          claimed,
          String(org),
          sender.fromName || sender.name,
          sender.fromEmail
        );
      } catch (error) {
        await OrganizationEmailSettings.updateOne(
          attemptFilter,
          {
            $set: {
              lastTestStatus:
                error instanceof SmtpTestUncertainError
                  ? "uncertain"
                  : "failed",
            },
          }
        ).catch(() => undefined);

        throw new EmailSettingsError(
          502,
          error instanceof SmtpTestUncertainError ||
          error instanceof SmtpConnectionError
            ? error.message
            : "Unable to confirm test email submission."
        );
      }

      let senderVerified = false;

      // Record the acceptance without resending if DB updates fail.
      try {
        const recorded = await OrganizationEmailSettings.updateOne(
          attemptFilter,
          {
            $set: {
              lastTestStatus: "accepted",
              lastTestMessageId: result.messageId,
            },
          }
        );

        if (recorded.matchedCount === 1) {
          const updated = await EmailSender.updateOne(
            {
              _id: sender._id,
              organization: org,
              fromEmail: sender.fromEmail,
              provider: "smtp",
              updatedAt: sender.updatedAt,
            },
            {
              $set: {
                verificationStatus: "verified",
                verifiedSettingsRevision: claimed.revision,
                verifiedAt: new Date(),
                enabled: false,
              },
            }
          );

          senderVerified = updated.matchedCount === 1;
        }
      } catch {
        // Submission was accepted; do not suggest an automatic retry.
      }

      res.json({
        success: true,
        data: {
          accepted: true,
          senderVerified,
          recipient: result.recipient,
          messageId: result.messageId,
        },
      });
    } catch (error) {
      emailSettingsFailure(res, error);
    }
  }
);

export default router;
