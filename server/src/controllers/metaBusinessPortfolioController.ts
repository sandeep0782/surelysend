import { Request, Response } from "express";
import mongoose from "mongoose";
import { discoverMetaBusiness } from "../services/metaBusinessDiscoveryService";
import { MetaBusinessPortfolio } from "../models/MetaBusinessPortfolio";
import { Organization } from "../models/Organization";
import WhatsAppAccount from "../models/WhatsAppAccount";

export async function fetchAndSaveMetaPortfolio(
  req: Request,
  res: Response,
): Promise<void> {
  res.setHeader("Cache-Control", "no-store");

  try {
    const { organizationId, businessPortfolioId } = req.body;

    if (
      typeof organizationId !== "string" ||
      !mongoose.isValidObjectId(organizationId) ||
      typeof businessPortfolioId !== "string" ||
      !/^\d+$/.test(businessPortfolioId)
    ) {
      res.status(400).json({
        success: false,
        message: "Valid Organization ID and Business Portfolio ID required.",
      });
      return;
    }

    const token = process.env.META_ACCESS_TOKEN?.trim();

    if (!token) {
      res.status(503).json({
        success: false,
        message: "Meta access token not configured.",
      });
      return;
    }

    const details = await discoverMetaBusiness(
      businessPortfolioId,
      token,
    );

    const portfolio = await MetaBusinessPortfolio.findOneAndUpdate(
      { organizationId, businessPortfolioId },
      {
        $set: {
          businessName: details.businessName,
          totalWabas: details.totalWabas,
          whatsappAccounts: details.whatsappAccounts,
          lastSyncedAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );

    res.status(200).json({
      success: true,
      data: portfolio,
    });
  } catch (error) {
    console.error("[META PORTFOLIO SAVE]", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch or save Meta Business Portfolio.",
    });
  }
}

export async function saveMetaPortfolio(
  req: Request,
  res: Response,
): Promise<void> {
  res.setHeader("Cache-Control", "no-store");

  try {
    const { organizationId, businessPortfolioId, phoneNumberId } = req.body ?? {};

    if (
      typeof organizationId !== "string" ||
      !mongoose.isValidObjectId(organizationId) ||
      typeof businessPortfolioId !== "string" ||
      !/^\d+$/.test(businessPortfolioId)
    ) {
      res.status(400).json({
        success: false,
        message: "Valid Organization ID and Business Portfolio ID required.",
      });
      return;
    }

    const organization = await Organization.findById(organizationId);

    if (!organization || organization.status !== "active") {
      res.status(400).json({
        success: false,
        message: "Organization not found or inactive.",
      });
      return;
    }

    const token = process.env.META_ACCESS_TOKEN?.trim();

    if (!token) {
      res.status(503).json({
        success: false,
        message: "Meta access token not configured.",
      });
      return;
    }

    // Never trust portfolio details supplied by the browser.
    const details = await discoverMetaBusiness(
      businessPortfolioId,
      token,
    );

    if (typeof phoneNumberId !== "string" || !/^\d+$/.test(phoneNumberId)) {
      res.status(400).json({
        success: false,
        message: "Select a valid WhatsApp phone number before saving.",
      });
      return;
    }

    const selectedWaba = details.whatsappAccounts.find(
      (waba) => waba.phoneNumbers?.some(
        (phone) => phone.phoneNumberId === phoneNumberId
      )
    );

    const selectedPhone = selectedWaba?.phoneNumbers?.find(
      (phone) => phone.phoneNumberId === phoneNumberId
    );

    if (!selectedWaba || !selectedPhone?.displayPhoneNumber) {
      res.status(400).json({
        success: false,
        message: "Selected phone number was not found in Meta.",
      });
      return;
    }

    const existingAccount = await WhatsAppAccount.findOne({ phoneNumberId });

    if (
      existingAccount &&
      existingAccount.organization.toString() !== organizationId
    ) {
      res.status(409).json({
        success: false,
        message: "This WhatsApp number belongs to another organization.",
      });
      return;
    }

    const portfolio = await MetaBusinessPortfolio.findOneAndUpdate(
      { organizationId, businessPortfolioId },
      {
        $set: {
          businessName: details.businessName,
          totalWabas: details.totalWabas,
          whatsappAccounts: details.whatsappAccounts,
          lastSyncedAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );

    const account = existingAccount || await WhatsAppAccount.findOneAndUpdate(
      { phoneNumberId },
      {
        $setOnInsert: {
          organization: organizationId,
          metaBusinessPortfolio: portfolio._id,
          name: selectedPhone.verifiedName || selectedPhone.displayPhoneNumber,
          provider: "meta-cloud-api",
          wabaId: selectedWaba.wabaId,
          phoneNumberId,
          displayPhoneNumber: selectedPhone.displayPhoneNumber,
          verifiedName: selectedPhone.verifiedName || "",
          qualityRating: selectedPhone.qualityRating || "",
          status: "pending",
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    if (!account) {
      res.status(500).json({
        success: false,
        message: "WhatsApp account registration failed.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: portfolio,
      accountId: account._id,
      accountStatus: account.status,
    });
  } catch (error) {
    console.error("[META PORTFOLIO SAVE]", error);

    res.status(500).json({
      success: false,
      message: "Unable to save Meta Business Portfolio.",
    });
  }
}
