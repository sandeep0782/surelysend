import type { Request, Response } from "express";
import mongoose from "mongoose";
import crypto from "node:crypto";
import { z } from "zod";

import { SupportTicket } from "../models/SupportTicket.js";
import { TicketMessage } from "../models/TicketMessage.js";
import { Organization } from "../models/Organization.js";

const createTicketSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(10000),
  category: z.enum([
    "whatsapp-api",
    "campaign",
    "template",
    "message-delivery",
    "billing",
    "account",
    "technical",
    "other",
  ]),
  organizationId: z.string().optional(),
}).strict();

function handleError(error: unknown, res: Response) {
  console.error("Support ticket error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

// POST /api/support/tickets
export async function createTicket(req: Request, res: Response) {
  try {
    const auth = req.authUser;

    if (!auth) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const parsed = createTicketSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket details",
        errors: z.flattenError(parsed.error),
      });
    }

    const isSuperAdmin = auth.role === "super-admin";

    const organizationId = isSuperAdmin
      ? parsed.data.organizationId
      : auth.organizationId;

    if (
      !organizationId ||
      !mongoose.isValidObjectId(organizationId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid organization is required",
      });
    }

    const organization = await Organization.findById(organizationId);

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }

    const ticketNumber =
      "SS-" + crypto.randomBytes(8).toString("hex").toUpperCase();

    const ticket = await SupportTicket.create({
      ticketNumber,
      organization: organization._id,
      createdBy: auth.id,
      subject: parsed.data.subject,
      description: parsed.data.description,
      category: parsed.data.category,
      priority: "medium",
      status: "open",
    });

    return res.status(201).json({
      success: true,
      message: "Support ticket created",
      ticket,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// GET /api/support/tickets
export async function listTickets(req: Request, res: Response) {
  try {
    const auth = req.authUser;

    if (!auth) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const filter =
      auth.role === "super-admin"
        ? {}
        : { organization: auth.organizationId };

    if (auth.role !== "super-admin" && !auth.organizationId) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const tickets = await SupportTicket.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("organization", "name")
      .populate("createdBy", "name email")
      .lean();

    return res.status(200).json({
      success: true,
      tickets,
      total: tickets.length,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// GET /api/support/tickets/:id
export async function getTicket(req: Request, res: Response) {
  try {
    const auth = req.authUser;

    if (!auth) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID",
      });
    }

    const filter =
      auth.role === "super-admin"
        ? { _id: id }
        : { _id: id, organization: auth.organizationId };

    if (auth.role !== "super-admin" && !auth.organizationId) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const ticket = await SupportTicket.findOne(filter)
      .populate("organization", "name")
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email")
      .lean();

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    const messageFilter =
      auth.role === "super-admin"
        ? { ticket: ticket._id }
        : { ticket: ticket._id, isInternalNote: false };

    const messages = await TicketMessage.find(messageFilter)
      .sort({ createdAt: 1 })
      .populate("sender", "name email")
      .lean();

    return res.status(200).json({
      success: true,
      ticket,
      messages,
    });
  } catch (error) {
    return handleError(error, res);
  }
}


// POST /api/support/tickets/:id/messages
export async function addTicketMessage(req: Request, res: Response) {
  try {
    const auth = req.authUser;
    if (!auth) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const parsed = z.object({
      message: z.string().trim().min(1).max(10000),
      isInternalNote: z.boolean().optional().default(false),
    }).strict().safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid message",
        errors: z.flattenError(parsed.error),
      });
    }

    const id = req.params.id;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID",
      });
    }

    const isAdmin = auth.role === "super-admin";

    if (parsed.data.isInternalNote && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Internal notes are restricted",
      });
    }

    if (!isAdmin && !auth.organizationId) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const filter = isAdmin
      ? { _id: id }
      : { _id: id, organization: auth.organizationId };

    const ticket = await SupportTicket.findOne(filter);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    if (ticket.status === "closed") {
      return res.status(409).json({
        success: false,
        message: "Closed tickets cannot receive replies",
      });
    }

    const reply = await TicketMessage.create({
      ticket: ticket._id,
      sender: auth.id,
      message: parsed.data.message,
      isInternalNote: parsed.data.isInternalNote,
      attachments: [],
    });

    return res.status(201).json({
      success: true,
      message: "Reply added successfully",
      reply,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// PATCH /api/support/tickets/:id
export async function updateTicket(req: Request, res: Response) {
  try {
    const auth = req.authUser;

    if (!auth || auth.role !== "super-admin") {
      return res.status(403).json({
        success: false,
        message: "Super Admin access required",
      });
    }

    const parsed = z.object({
      status: z.enum([
        "open",
        "in-progress",
        "waiting-for-customer",
        "resolved",
        "closed",
      ]).optional(),
      priority: z.enum([
        "low",
        "medium",
        "high",
        "urgent",
      ]).optional(),
      assignedTo: z.string().nullable().optional(),
    }).strict().refine(
      data => Object.keys(data).length > 0,
      "At least one field is required",
    ).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket update",
        errors: z.flattenError(parsed.error),
      });
    }

    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID",
      });
    }

    const updates: Record<string, unknown> = {};

    if (parsed.data.priority !== undefined) {
      updates.priority = parsed.data.priority;
    }

    if (parsed.data.status !== undefined) {
      updates.status = parsed.data.status;

      updates.resolvedAt =
        parsed.data.status === "resolved" ||
        parsed.data.status === "closed"
          ? new Date()
          : null;

      updates.closedAt =
        parsed.data.status === "closed"
          ? new Date()
          : null;
    }

    if (parsed.data.assignedTo !== undefined) {
      if (parsed.data.assignedTo === null) {
        updates.assignedTo = null;
      } else {
        const { User } = await import("../models/User.js");

        if (!mongoose.isValidObjectId(parsed.data.assignedTo)) {
          return res.status(400).json({
            success: false,
            message: "Invalid assignee ID",
          });
        }

        const assignee = await User.findOne({
          _id: parsed.data.assignedTo,
          role: "super-admin",
          status: "active",
        });

        if (!assignee) {
          return res.status(400).json({
            success: false,
            message: "Active Super Admin assignee required",
          });
        }

        updates.assignedTo = assignee._id;
      }
    }

    const ticket = await SupportTicket.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true },
    );

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Ticket updated successfully",
      ticket,
    });
  } catch (error) {
    return handleError(error, res);
  }
}
