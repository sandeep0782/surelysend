import type { Request, Response } from "express";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import WhatsAppQrConnection from "../models/WhatsAppQrConnection.js";
import { Organization } from "../models/Organization.js";

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  organization: z.string().optional(),
}).strict();

function getOrganizationFilter(req: Request) {
  const auth = req.authUser;

  if (!auth) {
    return null;
  }

  if (auth.role === "super-admin") {
    const requestedOrganization =
      req.method === "POST" && req.path === "/"
        ? req.body?.organization
        : req.query.organization;

    if (
      typeof requestedOrganization !== "string" ||
      !mongoose.isValidObjectId(requestedOrganization)
    ) {
      return null;
    }

    return {
      organization: requestedOrganization,
    };
  }

  if (!auth.organizationId) {
    return null;
  }

  return {
    organization: auth.organizationId,
  };
}

export async function listQrConnections(req: Request, res: Response) {
  try {
    const filter = getOrganizationFilter(req);

    if (!filter) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const connections = await WhatsAppQrConnection.find(filter)
      .select("+sessionKey")
      .sort({ createdAt: -1 });

    const { getQrEngineSessionById } = await import(
      "../services/whatsAppQrEngineService.js"
    );

    const refreshed = await Promise.all(
      connections.map(async (connection) => {
        if (connection.isActive && connection.sessionKey) {
          try {
            const result = await getQrEngineSessionById(
              connection.sessionKey
            );

            const status = result.session.status;
            const now = new Date();

            const changes: Record<string, unknown> = {
              status,
              displayPhoneNumber: result.session.phone ?? "",
              pushName: result.session.name ?? "",
            };

            if (status === "connected" &&
                connection.status !== "connected") {
              changes.lastConnectedAt = now;
            }

            if (status !== "connected" &&
                connection.status === "connected") {
              changes.lastDisconnectedAt = now;
            }

            await WhatsAppQrConnection.updateOne(
              { _id: connection._id, ...filter, isActive: true },
              { $set: changes }
            );

            connection.set(changes);
          } catch (error) {
            console.error(
              "QR status refresh failed:",
              String(connection._id),
              error instanceof Error ? error.message : error
            );

            connection.status = "error";
          }
        }

        const item = connection.toObject();
        delete (item as unknown as Record<string, unknown>).sessionKey;
        return item;
      })
    );

    return res.json({
      success: true,
      connections: refreshed,
    });
  } catch (error) {
    console.error("List QR connections error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load QR connections",
    });
  }
}

export async function createQrConnection(req: Request, res: Response) {
  try {
    const filter = getOrganizationFilter(req);

    if (!filter) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const organization = await Organization.findById(
      filter.organization,
    ).select("status");

    if (!organization || organization.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Selected organization is not active",
      });
    }

    const parsed = createSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid connection name",
      });
    }

    const connection = await WhatsAppQrConnection.create({
      organization: filter.organization,
      name: parsed.data.name,
      provider: "qr-session",
      sessionKey: `qr-${randomUUID()}`,
      status: "disconnected",
      createdBy: req.authUser!.id,
    });

    return res.status(201).json({
      success: true,
      message: "QR connection created",
      connection: {
        _id: connection._id,
        organization: connection.organization,
        name: connection.name,
        provider: connection.provider,
        status: connection.status,
        createdAt: connection.createdAt,
      },
    });
  } catch (error) {
    console.error("Create QR connection error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create QR connection",
    });
  }
}

export async function deleteQrConnection(req: Request, res: Response) {
  try {
    const filter = getOrganizationFilter(req);

    if (!filter) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid connection ID",
      });
    }

    const connection = await WhatsAppQrConnection.findOne({
      _id: id,
      ...filter,
    });

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Connection not found",
      });
    }

    if (connection.status !== "disconnected" &&
        connection.status !== "error") {
      return res.status(409).json({
        success: false,
        message: "Disconnect this account before deleting it",
      });
    }

    await connection.deleteOne();

    return res.json({
      success: true,
      message: "QR connection deleted",
    });
  } catch (error) {
    console.error("Delete QR connection error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to delete QR connection",
    });
  }
}

export async function startQrConnection(req: Request, res: Response) {
  try {
    if (!["super-admin", "organization-admin"].includes(req.authUser?.role ?? "")) {
      return res.status(403).json({
        success: false,
        message: "Organization Admin access required",
      });
    }

    const filter = getOrganizationFilter(req);

    if (!filter) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid connection ID",
      });
    }

    const connection = await WhatsAppQrConnection.findOne({
      _id: id,
      ...filter,
      isActive: true,
    }).select("+sessionKey");

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Connection not found",
      });
    }

    const sessionId = connection.sessionKey;

    if (
      !/^qr-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)
    ) {
      return res.status(409).json({
        success: false,
        message: "Legacy QR connection requires migration",
      });
    }

    const { startQrEngineSession } = await import(
      "../services/whatsAppQrEngineService.js"
    );

    const result = await startQrEngineSession(sessionId);

    await WhatsAppQrConnection.updateOne(
      { _id: connection._id, ...filter },
      { $set: { status: result.session.status } },
    );

    return res.status(202).json({
      success: true,
      connectionId: connection._id,
      status: result.session.status,
      qrAvailable: result.session.qrAvailable,
    });
  } catch (error) {
    console.error("Start QR connection error:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to start WhatsApp QR connection",
    });
  }
}


// Retrieve the current status of an organization-owned QR connection.
export async function getQrConnectionStatus(req: Request, res: Response) {
  try {
    const filter = getOrganizationFilter(req);

    if (!filter) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid connection ID",
      });
    }

    const connection = await WhatsAppQrConnection.findOne({
      _id: id,
      ...filter,
      isActive: true,
    }).select("+sessionKey");

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Connection not found",
      });
    }

    const { getQrEngineSessionById } = await import(
      "../services/whatsAppQrEngineService.js"
    );

    const result = await getQrEngineSessionById(connection.sessionKey);

    await WhatsAppQrConnection.updateOne(
      { _id: connection._id, ...filter },
      {
        $set: {
          status: result.session.status,
          displayPhoneNumber: result.session.phone ?? "",
          pushName: result.session.name ?? "",
        },
      },
    );

    return res.json({
      success: true,
      connectionId: connection._id,
      session: result.session,
    });
  } catch (error) {
    console.error("QR connection status error:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to retrieve QR connection status",
    });
  }
}

// Retrieve QR data only for an organization-owned connection.
export async function getQrConnectionCode(req: Request, res: Response) {
  try {
    const filter = getOrganizationFilter(req);

    if (!filter) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid connection ID",
      });
    }

    const connection = await WhatsAppQrConnection.findOne({
      _id: id,
      ...filter,
      isActive: true,
    }).select("+sessionKey");

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Connection not found",
      });
    }

    const { getQrEngineQrCodeById } = await import(
      "../services/whatsAppQrEngineService.js"
    );

    const result = await getQrEngineQrCodeById(connection.sessionKey);

    res.setHeader("Cache-Control", "no-store");

    return res.json({
      success: true,
      qr: result.qr,
    });
  } catch (error) {
    console.error("QR code retrieval error:", error);

    return res.status(502).json({
      success: false,
      message: "QR code is not currently available",
    });
  }
}


// Send one individual test message through an organization-owned QR session.
export async function sendQrTestMessage(req: Request, res: Response) {
  try {
    if (!["super-admin", "organization-admin"].includes(req.authUser?.role ?? "")) {
      return res.status(403).json({
        success: false,
        message: "Organization Admin access required",
      });
    }

    const filter = getOrganizationFilter(req);

    if (!filter) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid connection ID",
      });
    }

    const parsed = z.object({
      to: z.string().regex(/^[1-9][0-9]{7,14}$/),
      text: z.string().trim().min(1).max(4096),
    }).strict().safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid international phone number and message.",
      });
    }

    const connection = await WhatsAppQrConnection.findOne({
      _id: id,
      ...filter,
      isActive: true,
    }).select("+sessionKey");

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "QR connection not found",
      });
    }

    const {
      getQrEngineSessionById,
      sendQrEngineTestMessage,
    } = await import("../services/whatsAppQrEngineService.js");

    const session = await getQrEngineSessionById(connection.sessionKey);

    if (session.session.status !== "connected") {
      return res.status(409).json({
        success: false,
        message: "WhatsApp QR session is not connected.",
      });
    }

    const result = await sendQrEngineTestMessage(
      connection.sessionKey,
      parsed.data.to,
      parsed.data.text,
    );

    return res.json(result);
  } catch (error) {
    console.error("QR test message error:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to send QR test message.",
    });
  }
}


// Send an image to one recipient through an organization-owned QR connection.
export async function sendQrImageMessage(req: Request, res: Response) {
  try {
    if (!["super-admin", "organization-admin"].includes(req.authUser?.role ?? "")) {
      return res.status(403).json({
        success: false,
        message: "Organization Admin access required",
      });
    }

    const filter = getOrganizationFilter(req);

    if (!filter) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid connection ID",
      });
    }

    const parsed = z.object({
      to: z.string().regex(/^[1-9][0-9]{7,14}$/),
      imageUrl: z.string().url().max(2048).refine(
        (value) => {
          try {
            const url = new URL(value);
            return url.protocol === "https:" &&
              !url.username &&
              !url.password;
          } catch {
            return false;
          }
        },
        "A public HTTPS image URL is required"
      ),
      caption: z.string().max(4096).default(""),
    }).strict().safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid recipient, image URL, or caption.",
      });
    }

    const { imageUrl, caption, to } = parsed.data;

    const connection = await WhatsAppQrConnection.findOne({
      _id: id,
      ...filter,
      isActive: true,
    }).select("+sessionKey");

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "QR connection not found.",
      });
    }

    const {
      getQrEngineSessionById,
      sendQrEngineImageMessage,
    } = await import("../services/whatsAppQrEngineService.js");

    const session = await getQrEngineSessionById(connection.sessionKey);

    if (session.session.status !== "connected") {
      return res.status(409).json({
        success: false,
        message: "WhatsApp QR session is not connected.",
      });
    }

    const result = await sendQrEngineImageMessage(
      connection.sessionKey,
      to,
      imageUrl,
      caption,
    );

    return res.json(result);
  } catch (error) {
    console.error("QR image message error:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to send QR image message.",
    });
  }
}
