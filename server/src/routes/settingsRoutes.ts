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

export default router;
