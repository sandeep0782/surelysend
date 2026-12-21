import type { Request, Response } from "express";
import mongoose from "mongoose";
import { Organization } from "../models/Organization.js";
import { OrganizationQrSettings } from "../models/OrganizationQrSettings.js";
import { getOrganizationQrSettings } from "../services/organizationQrSettingsService.js";
import { isValidQrCampaignSetting } from "../services/qrCampaignSettingsBounds.js";
import { logActivity } from "../services/activityLogService.js";

const keys = [
  "maxRecipientsPerCampaign",
  "sendIntervalSeconds",
  "maxRecipientsPerDay",
] as const;

export async function getOrganizationQrSettingsController(
  req: Request,
  res: Response
) {
  try {
    const id = String(req.params.id);

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID",
      });
    }

    const organization = await Organization.findById(id).lean();

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }

    const settings = await getOrganizationQrSettings(id);

    return res.json({
      success: true,
      organizationId: id,
      settings: {
        ...settings,
        sendIntervalSeconds: settings.sendIntervalMs / 1000,
      },
    });
  } catch (error) {
    console.error("[ORG QR SETTINGS GET]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load organization QR settings",
    });
  }
}

export async function updateOrganizationQrSettingsController(
  req: Request,
  res: Response
) {
  try {
    if (req.authUser?.role !== "super-admin") {
      return res.status(403).json({
        success: false,
        message: "Super Admin access required",
      });
    }

    const id = String(req.params.id);

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID",
      });
    }

    const body = req.body;

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length !== 5 ||
      Object.keys(body).some(
        key => ![...keys, "planCode", "defaultQrMessageFormat"].includes(key)
      ) ||
      typeof body.planCode !== "string" ||
      !["image-with-caption", "product-preview"].includes(
        body.defaultQrMessageFormat
      ) ||
      !/^[a-z0-9][a-z0-9-]{0,49}$/.test(body.planCode) ||
      !keys.every(key =>
        isValidQrCampaignSetting(key, body[key])
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization QR settings",
      });
    }

    const organization = await Organization.findById(id);

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }

    const settings = {
      planCode: body.planCode,
      maxRecipientsPerCampaign: body.maxRecipientsPerCampaign,
      sendIntervalSeconds: body.sendIntervalSeconds,
      maxRecipientsPerDay: body.maxRecipientsPerDay,
      defaultQrMessageFormat: body.defaultQrMessageFormat as
        | "image-with-caption"
        | "product-preview",
    };

    await OrganizationQrSettings.findOneAndUpdate(
      { organization: organization._id },
      {
        $set: {
          ...settings,
          updatedBy: req.authUser.id,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    );

    await logActivity({
      actorId: req.authUser.id,
      action: "organization.qr-settings.updated",
      resourceType: "organization",
      resourceId: id,
      description: "Updated organization QR campaign limits",
      changes: { qrCampaignSettings: settings },
    });

    return res.json({
      success: true,
      organizationId: id,
      settings,
    });
  } catch (error) {
    console.error("[ORG QR SETTINGS PATCH]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update organization QR settings",
    });
  }
}
