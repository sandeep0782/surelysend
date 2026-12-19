import mongoose, { Schema, type Types } from "mongoose";

export interface ITicketAttachment {
  name: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface ITicketMessage {
  ticket: Types.ObjectId;
  sender: Types.ObjectId;
  message: string;
  attachments: ITicketAttachment[];
  isInternalNote: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const attachmentSchema = new Schema<ITicketAttachment>(
  {
    name: {
      type: String,
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const ticketMessageSchema = new Schema<ITicketMessage>(
  {
    ticket: {
      type: Schema.Types.ObjectId,
      ref: "SupportTicket",
      required: true,
      index: true,
    },

    sender: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },

    attachments: {
      type: [attachmentSchema],
      default: [],
    },

    isInternalNote: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

ticketMessageSchema.index({
  ticket: 1,
  createdAt: 1,
});

export const TicketMessage =
  mongoose.models.TicketMessage ||
  mongoose.model<ITicketMessage>(
    "TicketMessage",
    ticketMessageSchema,
  );
