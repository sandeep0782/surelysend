import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { parse } from "csv-parse/sync";
import { Types } from "mongoose";

import Campaign from "../models/Campaign";
import CampaignRecipient from "../models/CampaignRecipient";
import Contact from "../models/Contact";
import CampaignRun from "../models/CampaignRun";

export async function importCampaignRecipients(req: Request, res: Response) {
  try {
    const campaignId = String(req.params.id);

    if (!Types.ObjectId.isValid(campaignId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Excel or CSV file is required",
      });
    }

    const campaign = await Campaign.findOne({
      _id: campaignId,
    });

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found",
      });
    }

    if (!["draft", "completed", "failed"].includes(campaign.status)) {
      return res.status(409).json({
        success: false,
        message: "Import not allowed in this campaign status",
      });
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      organization: campaign.organization,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      return res.status(409).json({
        success: false,
        message: "Cannot import while a campaign run is active",
      });
    }

    type ImportRow = {
      phoneNumber?: string;
      name?: string;
      optedIn?: string;
      optInSource?: string;
      optedInAt?: string;
    };

    let rows: ImportRow[] = [];

    if (req.file.originalname.toLowerCase().endsWith(".csv")) {
      rows = parse(req.file.buffer, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        trim: true,
      }) as ImportRow[];
    } else {
      const workbook = new ExcelJS.Workbook();

      await workbook.xlsx.load(
        req.file.buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
      );

      const sheet = workbook.worksheets[0];

      if (!sheet) {
        return res.status(400).json({
          success: false,
          message: "Excel worksheet not found",
        });
      }

      const headers: string[] = [];

      sheet.getRow(1).eachCell((cell, col) => {
        headers[col - 1] = String(cell.text).trim();
      });

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;

        const item: Record<string, string> = {};

        headers.forEach((header, index) => {
          if (header) {
            item[header] = String(row.getCell(index + 1).text).trim();
          }
        });

        rows.push(item);
      });
    }

    const now = new Date();
    const valid = new Map<
      string,
      {
        phoneNumber: string;
        name: string;
        optedIn: boolean;
        optInSource: string;
        optedInAt: Date;
      }
    >();

    let invalid = 0;

    for (const row of rows) {
      const phoneNumber = String(row.phoneNumber ?? "").trim();
      const source = String(row.optInSource ?? "").trim();
      const consentDate = new Date(String(row.optedInAt ?? ""));

      if (
        !/^[1-9]\d{7,14}$/.test(phoneNumber) ||
        String(row.optedIn ?? "").toLowerCase() !== "true" ||
        source.length < 2 ||
        Number.isNaN(consentDate.getTime()) ||
        consentDate > now
      ) {
        invalid++;
        continue;
      }

      if (!valid.has(phoneNumber)) {
        valid.set(phoneNumber, {
          phoneNumber,
          name: String(row.name ?? "")
            .trim()
            .slice(0, 150),
          optedIn: true,
          optInSource: source.slice(0, 250),
          optedInAt: consentDate,
        });
      }
    }

    // Save every valid phone number to organization Master Contacts.
    // Missing consent never becomes an opt-in.
    const masterContacts = new Map<string, {
      phoneNumber: string;
      name: string;
      optedIn: boolean;
      optInSource: string;
      optedInAt: Date | null;
    }>();

    for (const row of rows) {
      const phoneNumber = String(row.phoneNumber ?? "").trim();

      if (!/^[1-9]\d{7,14}$/.test(phoneNumber)) continue;

      const consented = valid.get(phoneNumber);

      if (!masterContacts.has(phoneNumber)) {
        masterContacts.set(phoneNumber, {
          phoneNumber,
          name: String(row.name ?? "").trim().slice(0, 150),
          optedIn: Boolean(consented),
          optInSource: consented?.optInSource ?? "",
          optedInAt: consented?.optedInAt ?? null,
        });
      }
    }

    if (masterContacts.size > 0) {
      await Contact.bulkWrite(
        [...masterContacts.values()].map((contact) => ({
          updateOne: {
            filter: {
              organization: campaign.organization,
              phoneNumber: contact.phoneNumber,
            },
            update: {
              $setOnInsert: {
                organization: campaign.organization,
                ...contact,
                consentStatus: contact.optedIn ? "opted_in" : "pending",
                isActive: true,
              },
            },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    }

    if (valid.size === 0) {
      return res.status(200).json({
        success: true,
        message: "Contacts saved to Master Contacts. No consented campaign recipients found.",
        totalRows: rows.length,
        masterContactsProcessed: masterContacts.size,
        validUnique: 0,
        inserted: 0,
        duplicates: 0,
        invalid,
        totalRecipients: await CampaignRecipient.countDocuments({
          campaign: campaign._id,
          organization: campaign.organization,
        }),
      });
    }

    const operations = [...valid.values()].map((recipient) => ({
      updateOne: {
        filter: {
          campaign: campaign._id,
          phoneNumber: recipient.phoneNumber,
        },
        update: {
          $setOnInsert: {
            organization: campaign.organization,
            campaign: campaign._id,
            ...recipient,
            status: "pending",
          },
        },
        upsert: true,
      },
    }));

    const result = await CampaignRecipient.bulkWrite(operations, {
      ordered: false,
    });

    const totalRecipients = await CampaignRecipient.countDocuments({
      campaign: campaign._id,
    });

    await Campaign.updateOne(
      {
        _id: campaign._id,
        organization: campaign.organization,
        status: { $in: ["draft", "completed", "failed"] },
      },
      { $set: { totalRecipients } },
    );

    return res.status(200).json({
      success: true,
      message: "Import completed",
      totalRows: rows.length,
      validUnique: valid.size,
      inserted: result.upsertedCount,
      duplicates: valid.size - result.upsertedCount,
      invalid,
      totalRecipients,
    });
  } catch (error) {
    console.error("[CAMPAIGN IMPORT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to import recipients",
    });
  }
}
