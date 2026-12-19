import mongoose, { Schema, type Types } from "mongoose";

export type TicketStatus =
  | "open"
  | "in-progress"
  | "waiting-for-customer"
  | "resolved"
  | "closed";

export type TicketPriority =
  | "low"
  | "medium"
  | "high"
  | "urgent";

export type TicketCategory =
  | "whatsapp-api"
  | "campaign"
  | "template"
  | "message-delivery"
  | "billing"
  | "account"
  | "technical"
  | "other";

export interface ISupportTicket {
  ticketNumber: string;
  organization: Types.ObjectId;
  createdBy: Types.ObjectId;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo: Types.ObjectId | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },

    category: {
      type: String,
      enum: [
        "whatsapp-api",
        "campaign",
        "template",
        "message-delivery",
        "billing",
        "account",
        "technical",
        "other",
      ],
      required: true,
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },

    status: {
      type: String,
      enum: [
        "open",
        "in-progress",
        "waiting-for-customer",
        "resolved",
        "closed",
      ],
      default: "open",
    },

    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    resolvedAt: {
      type: Date,
      default: null,
    },

    closedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

supportTicketSchema.index({
  organization: 1,
  createdAt: -1,
});

supportTicketSchema.index({
  status: 1,
  priority: 1,
});

export const SupportTicket =
  mongoose.models.SupportTicket ||
  mongoose.model<ISupportTicket>(
    "SupportTicket",
    supportTicketSchema,
  );
