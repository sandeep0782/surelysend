import { Request, Response } from "express";
import { Types } from "mongoose";
import ExcelJS from "exceljs";
import { parse } from "csv-parse/sync";

import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import { findOrCreateGlobalContact } from "../services/globalContactService";

type ImportRow = {
  phoneNumber?: string;
  name?: string;
  email?: string;
  gender?: string;
  city?: string;
  state?: string;
  optedIn?: string;
  optInSource?: string;
  optedInAt?: string;
};

export async function importContacts(req: Request, res: Response) {
  try {
    const organizationId =
      req.authUser?.role === "super-admin"
        ? String(req.body.organizationId ?? "")
        : req.authUser?.organizationId;

    if (!organizationId || !Types.ObjectId.isValid(organizationId)) {
      return res.status(400).json({
        success: false,
        message: "Valid organization ID required",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Excel or CSV file required",
      });
    }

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
        req.file.buffer as unknown as Parameters<
          typeof workbook.xlsx.load
        >[0],
      );

      const sheet = workbook.worksheets[0];

      if (!sheet) {
        return res.status(400).json({
          success: false,
          message: "Worksheet not found",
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

    const unique = new Map<string, {
      phoneNumber: string;
      name: string;
      email: string;
      gender: string;
      city: string;
      state: string;
      optedIn: boolean;
      optInSource: string;
      optedInAt: Date | null;
    }>();

    let invalid = 0;

    for (const row of rows) {
      // Accept both readable and camelCase column headers.
      const normalized = Object.fromEntries(
        Object.entries(row).map(([key, value]) => [
          key.toLowerCase().replace(/[^a-z0-9]/g, ""),
          value,
        ])
      ) as Record<string, string | undefined>;

      row.phoneNumber = normalized.phonenumber ?? row.phoneNumber;
      row.name = normalized.name ?? row.name;
      row.email = normalized.email ?? row.email;
      row.gender = normalized.gender ?? row.gender;
      row.city = normalized.city ?? row.city;
      row.state = normalized.state ?? row.state;
      row.optedIn = normalized.optedin ?? row.optedIn;
      row.optInSource = normalized.optinsource
        ?? normalized.consentsource ?? row.optInSource;
      row.optedInAt = normalized.optedinat
        ?? normalized.consentdate ?? row.optedInAt;

      const rawPhone = String(row.phoneNumber ?? "").trim();
      let phoneNumber = rawPhone.replace(/[\s()-]/g, "");

      if (/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
        phoneNumber = phoneNumber.slice(1);
      } else if (/^00[1-9]\d{7,14}$/.test(phoneNumber)) {
        phoneNumber = phoneNumber.slice(2);
      } else if (/^[6-9]\d{9}$/.test(phoneNumber)) {
        phoneNumber = "91" + phoneNumber;
      } else if (/^0[6-9]\d{9}$/.test(phoneNumber)) {
        phoneNumber = "91" + phoneNumber.slice(1);
      }

      if (!/^[1-9]\d{7,14}$/.test(phoneNumber)) {
        invalid++;
        continue;
      }

      const email = String(
        row.email ?? (row as Record<string, string>).Email ?? ""
      ).trim().toLowerCase();

      if (
        email &&
        (email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      ) {
        invalid++;
        continue;
      }

      const source = String(row.optInSource ?? "").trim();
      const consentDate = new Date(String(row.optedInAt ?? ""));

      const optedIn =
        String(row.optedIn ?? "").toLowerCase() === "true" &&
        source.length >= 2 &&
        source !== "admin_verified_existing_consent" &&
        !Number.isNaN(consentDate.getTime()) &&
        consentDate <= now;

      if (!unique.has(phoneNumber)) {
        unique.set(phoneNumber, {
          phoneNumber,
          name: String(row.name ?? "").trim().slice(0, 150),
          email,
          gender: String(row.gender ?? "").trim().slice(0, 30),
          city: String(row.city ?? "").trim().slice(0, 100),
          state: String(row.state ?? "").trim().slice(0, 100),
          optedIn,
          optInSource: optedIn ? source.slice(0, 250) : "",
          optedInAt: optedIn ? consentDate : null,
        });
      }
    }

    if (unique.size === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid contacts found",
        invalid,
      });
    }

    const globalIds = new Map<string, Types.ObjectId>();

    for (const phoneNumber of unique.keys()) {
      const globalContactId =
        await findOrCreateGlobalContact(phoneNumber);

      globalIds.set(phoneNumber, globalContactId);
    }

    // IMPORT HISTORICAL SUPPRESSION
    const suppressionMap = new Map<string, {
      createdAt: Date;
      reason: string;
      source: string;
    }>();

    const phones = [...unique.keys()];

    for (let i = 0; i < phones.length; i += 1000) {
      const suppressions = await WhatsAppSuppression.find({
        organization: new Types.ObjectId(organizationId),
        phoneNumber: { $in: phones.slice(i, i + 1000) },
      }).lean();

      for (const item of suppressions) {
        suppressionMap.set(item.phoneNumber, item);
      }
    }

    const operations = [...unique.values()].map((contact) => ({
      updateOne: {
        filter: {
          organization: new Types.ObjectId(organizationId),
          phoneNumber: contact.phoneNumber,
        },
        update: {
          $setOnInsert: {
            organization: new Types.ObjectId(organizationId),
            ...contact,
            consentStatus: suppressionMap.has(contact.phoneNumber)
              ? "opted_out" as const
              : contact.optedIn
                ? "opted_in" as const
                : "pending" as const,
            optedIn: contact.optedIn &&
              !suppressionMap.has(contact.phoneNumber),
            // INITIAL CONTACT SUBSCRIPTION
            subscriptionEnabled:
              !suppressionMap.has(contact.phoneNumber),
            subscriptionStartedAt: now,
            optedOutAt:
              suppressionMap.get(contact.phoneNumber)?.createdAt ?? null,
            optOutReason:
              suppressionMap.get(contact.phoneNumber)?.reason ?? "",
            optOutSource:
              suppressionMap.get(contact.phoneNumber)?.source ?? "",
            globalContactId: globalIds.get(contact.phoneNumber),
            isActive: true,
            createdBy: req.authUser?.id,
          },
        },
        upsert: true,
      },
    }));

    const result = await Contact.bulkWrite(operations, {
      ordered: false,
    });

    for (const [phoneNumber, globalContactId] of globalIds) {
      await Contact.updateOne(
        {
          organization: new Types.ObjectId(organizationId),
          phoneNumber,
          globalContactId: { $ne: globalContactId },
        },
        {
          $set: { globalContactId },
        }
      );
    }

    // Enrich existing contacts only when their email is missing.
    // Never overwrite a saved email or change WhatsApp consent.
    let emailsUpdated = 0;

    for (const contact of unique.values()) {
      if (!contact.email) continue;

      const updated = await Contact.updateOne(
        {
          organization: new Types.ObjectId(organizationId),
          phoneNumber: contact.phoneNumber,
          $or: [
            { email: "" },
            { email: null },
            { email: { $exists: false } },
          ],
        },
        {
          $set: {
            email: contact.email,
            emailOptedIn: false,
          },
        }
      );

      emailsUpdated += updated.modifiedCount;
    }

    return res.json({
      success: true,
      message: "Contacts imported successfully",
      totalRows: rows.length,
      validUnique: unique.size,
      inserted: result.upsertedCount,
      emailsUpdated,
      duplicates: unique.size - result.upsertedCount,
      invalid,
    });
  } catch (error) {
    console.error("[CONTACT IMPORT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to import contacts",
    });
  }
}
