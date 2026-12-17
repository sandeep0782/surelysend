import { Request, Response } from "express";
import { Types } from "mongoose";
import Contact from "../models/Contact";
import { Organization } from "../models/Organization";
import ExcelJS from "exceljs";

function csvCell(value: unknown): string {
  let text = String(value ?? "");

  // Prevent spreadsheet formula injection.
  if (/^[\s]*[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export async function exportContacts(req: Request, res: Response) {
  try {
    if (req.authUser?.role !== "super-admin") {
      return res.status(403).json({
        success: false,
        message: "Super Admin access required",
      });
    }

    const organizationId = String(req.query.organizationId ?? "");
    const format = String(req.query.format ?? "csv");

    if (format !== "csv" && format !== "xlsx") {
      return res.status(400).json({
        success: false,
        message: "Only CSV and XLSX formats are supported",
      });
    }

    const filter: Record<string, unknown> = {
      organization: { $type: "objectId" },
    };

    if (organizationId) {
      if (!Types.ObjectId.isValid(organizationId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid organization ID",
        });
      }

      filter.organization = new Types.ObjectId(organizationId);
    }

    const organizations = await Organization.find(
      {},
      { _id: 1, name: 1 }
    ).lean();

    const organizationNames = new Map<string, string>(
      organizations.map(org => [
        String(org._id),
        String(org.name)
      ])
    );

    if (format === "xlsx") {
      const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
        stream: res,
        useStyles: true,
      });

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="surelysend_contacts.xlsx"'
      );
      res.setHeader("Cache-Control", "no-store");

      const sheet = workbook.addWorksheet("Contacts");

      sheet.columns = [
        { header: "Name", key: "name", width: 25 },
        { header: "Phone Number", key: "phoneNumber", width: 22 },
        { header: "Email", key: "email", width: 35 },
        { header: "Gender", key: "gender", width: 15 },
        { header: "City", key: "city", width: 22 },
        { header: "State", key: "state", width: 22 },
        { header: "Organization Name", key: "organizationName", width: 30 },
        { header: "Organization ID", key: "organization", width: 30 },
        { header: "Opted In", key: "optedIn", width: 15 },
        { header: "Consent Source", key: "optInSource", width: 25 },
        { header: "Consent Date", key: "optedInAt", width: 25 },
        { header: "Active", key: "isActive", width: 12 },
        { header: "Created At", key: "createdAt", width: 25 },
      ];

      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).commit();

      const cursor = Contact.find(filter)
        .sort({ createdAt: -1 })
        .lean()
        .cursor();

      for await (const contact of cursor) {
        const safe = (value: unknown) => {
          const text = String(value ?? "");
          return /^[\s]*[=+\-@\t\r]/.test(text)
            ? "'" + text
            : text;
        };

        sheet.addRow({
          name: safe(contact.name),
          phoneNumber: safe(contact.phoneNumber),
          email: safe(contact.email),
          gender: safe(contact.gender),
          city: safe(contact.city),
          state: safe(contact.state),
          organizationName: safe(
            organizationNames.get(String(contact.organization)) || ""
          ),
          organization: String(contact.organization),
          optedIn: contact.optedIn,
          optInSource: safe(contact.optInSource),
          optedInAt: contact.optedInAt?.toISOString() ?? "",
          isActive: contact.isActive,
          createdAt: contact.createdAt?.toISOString() ?? "",
        }).commit();
      }

      sheet.commit();
      await workbook.commit();
      return;
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="surelysend_contacts.csv"',
    );
    res.setHeader("Cache-Control", "no-store");

    res.write(
      "\uFEFF" +
      "name,phoneNumber,email,gender,city,state,organizationName,organizationId,optedIn,optInSource,optedInAt,isActive,createdAt\r\n",
    );

    const cursor = Contact.find(filter)
      .sort({ createdAt: -1 })
      .lean()
      .cursor();

    for await (const contact of cursor) {
      const values = [
        contact.name,
        contact.phoneNumber,
        contact.email ?? "",
        contact.gender ?? "",
        contact.city ?? "",
        contact.state ?? "",
        organizationNames.get(String(contact.organization)) || "",
        contact.organization,
        contact.optedIn,
        contact.optInSource,
        contact.optedInAt?.toISOString() ?? "",
        contact.isActive,
        contact.createdAt?.toISOString() ?? "",
      ];

      res.write(values.map(csvCell).join(",") + "\r\n");
    }

    res.end();
  } catch (error) {
    console.error("[CONTACT EXPORT ERROR]", error);

    if (res.headersSent) {
      res.destroy();
      return;
    }

    return res.status(500).json({
      success: false,
      message: "Unable to export contacts",
    });
  }
}
