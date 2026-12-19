import type { Request, Response } from "express";
import { Types } from "mongoose";
import Campaign from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient, {
  type RunRecipientStatus,
} from "../models/CampaignRunRecipient";

const statuses: RunRecipientStatus[] = [
  "pending", "queued", "sending", "send_unknown",
  "sent", "delivered", "read", "failed", "skipped",
];

function csvCell(value: unknown): string {
  let text = value == null ? "" : String(value);

  // Prevent spreadsheet applications interpreting user data as formulas.
  if (/^[\s\u0000-\u001f]*[=+@\-]/.test(text)) {
    text = "'" + text;
  }

  return '"' + text.replace(/"/g, '""') + '"';
}

function dateCell(value: Date | null | undefined): string {
  return value instanceof Date ? value.toISOString() : "";
}

export async function exportOrganizationRunRecipients(
  req: Request,
  res: Response
) {
  try {
    const auth = req.authUser;
    const { campaignId, runId } = req.params;

    if (
      !auth ||
      !["organization-admin", "campaign-manager", "viewer"].includes(auth.role) ||
      !auth.organizationId ||
      !Types.ObjectId.isValid(auth.organizationId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    if (
      typeof campaignId !== "string" ||
      typeof runId !== "string" ||
      !Types.ObjectId.isValid(campaignId) ||
      !Types.ObjectId.isValid(runId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign or run ID",
      });
    }

    const organization = new Types.ObjectId(auth.organizationId);
    const campaignObjectId = new Types.ObjectId(campaignId);
    const runObjectId = new Types.ObjectId(runId);

    const campaign = await Campaign.exists({
      _id: campaignObjectId,
      organization,
    });

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found",
      });
    }

    const run = await CampaignRun.exists({
      _id: runObjectId,
      organization,
      campaign: campaignObjectId,
      mode: "live",
    });

    if (!run) {
      return res.status(404).json({
        success: false,
        message: "Live campaign run not found",
      });
    }

    const status = typeof req.query.status === "string"
      ? req.query.status
      : "all";

    if (status !== "all" && !statuses.includes(status as RunRecipientStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid recipient status",
      });
    }

    const filter = {
      organization,
      campaign: campaignObjectId,
      campaignRun: runObjectId,
      ...(status !== "all" ? { status: status as RunRecipientStatus } : {}),
    };

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="campaign-recipients-${runId}.csv"`
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    res.write("\uFEFF");
    res.write(
      [
        "Name", "Phone Number", "Status", "Sent At",
        "Delivered At", "Read At", "Failure Reason",
      ].map(csvCell).join(",") + "\r\n"
    );

    const cursor = CampaignRunRecipient.find(filter)
      .select(
        "name phoneNumber status sentAt deliveredAt readAt failureReason"
      )
      .sort({ _id: 1 })
      .lean()
      .cursor();

    for await (const recipient of cursor) {
      if (res.destroyed) {
        await cursor.close();
        return;
      }

      const row = [
        recipient.name,
        recipient.phoneNumber,
        recipient.status,
        dateCell(recipient.sentAt),
        dateCell(recipient.deliveredAt),
        dateCell(recipient.readAt),
        recipient.failureReason,
      ];

      res.write(row.map(csvCell).join(",") + "\r\n");
    }

    return res.end();
  } catch (error) {
    console.error("[ORGANIZATION RECIPIENT CSV EXPORT ERROR]", error);

    if (res.headersSent) {
      return res.destroy();
    }

    return res.status(500).json({
      success: false,
      message: "Unable to export recipient report",
    });
  }
}
