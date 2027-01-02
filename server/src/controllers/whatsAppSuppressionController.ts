
import { Organization } from "../models/Organization";
import { optOutContact } from "../services/contactOptOutService";

import type { Request, Response } from "express";
import mongoose from "mongoose";

import WhatsAppSuppression from "../models/WhatsAppSuppression";

export async function suppressWhatsAppNumber(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    if (req.authUser?.role !== "super-admin") {
      res.status(403).json({
        success: false,
        message: "Suppression access denied",
      });
      return;
    }

    const { organizationId, phoneNumber, reason } = req.body;

    if (
      typeof organizationId !== "string" ||
      !mongoose.isValidObjectId(organizationId)
    ) {
      res.status(400).json({
        success: false,
        message: "Valid organizationId is required",
      });
      return;
    }

    if (
 typeof phoneNumber !== "string" ||
      !/^[1-9]\d{7,14}$/.test(phoneNumber)
    ) {
      res.status(400).json({
        success: false,
 message: "Valid phoneNumber is required",
      });
      return;
    }

    if (!await Organization.exists({ _id: organizationId })) {
      res.status(404).json({
        success: false,
        message: "Organization not found",
      });
      return;
    }

    const safeReason =
      typeof reason === "string" && reason.trim()
        ? reason.trim().slice(0, 250)
        : "opted_out";

    const suppression = await WhatsAppSuppression.findOneAndUpdate(
      {
        organization: organizationId,
        phoneNumber,
      },
      {
        $setOnInsert: {
          organization: organizationId,
          phoneNumber,
          reason: safeReason,
          source: "super-admin",
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
      },
    );

    await optOutContact(
      organizationId,
      phoneNumber,
      safeReason,
      "super-admin"
    );

    res.status(200).json({
      success: true,
      message: "WhatsApp number suppressed successfully",
      suppression: {
        id: suppression.id,
        organizationId: suppression.organization,
        phoneNumber: suppression.phoneNumber,
        reason: suppression.reason,
      },
    });
  } catch (error) {
    console.error("[WHATSAPP SUPPRESSION ERROR]", error);

    res.status(500).json({
      success: false,
      message: "Unable to suppress WhatsApp number",
    });
  }
}
