import mongoose, {
  Schema,
  type Document,
  type Model,
  type Types,
} from "mongoose";

export type WhatsAppQrConnectionStatus =
  | "disconnected"
  | "connecting"
  | "qr-ready"
  | "connected"
  | "error";

export interface IWhatsAppQrConnection extends Document {
  organization: Types.ObjectId;
  name: string;
  provider: "qr-session";
  sessionKey: string;
  displayPhoneNumber?: string;
  pushName?: string;
  status: WhatsAppQrConnectionStatus;
  lastConnectedAt?: Date | null;
  lastDisconnectedAt?: Date | null;
  lastError?: string;
  isActive: boolean;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppQrConnectionSchema =
  new Schema<IWhatsAppQrConnection>(
    {
      organization: {
        type: Schema.Types.ObjectId,
        ref: "Organization",
        required: true,
        index: true,
      },

      name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120,
      },

      provider: {
        type: String,
        enum: ["qr-session"],
        default: "qr-session",
        required: true,
        immutable: true,
      },

      sessionKey: {
        type: String,
        required: true,
        unique: true,
        immutable: true,
        select: false,
      },

      displayPhoneNumber: {
        type: String,
        trim: true,
        default: "",
      },

      pushName: {
        type: String,
        trim: true,
        default: "",
      },

      status: {
        type: String,
        enum: [
          "disconnected",
          "connecting",
          "qr-ready",
          "connected",
          "error",
        ],
        default: "disconnected",
        index: true,
      },

      lastConnectedAt: {
        type: Date,
        default: null,
      },

      lastDisconnectedAt: {
        type: Date,
        default: null,
      },

      lastError: {
        type: String,
        default: "",
      },

      isActive: {
        type: Boolean,
        default: true,
      },

      createdBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },
    {
      timestamps: true,
      versionKey: false,
    },
  );

WhatsAppQrConnectionSchema.index({
  organization: 1,
  createdAt: -1,
});

const WhatsAppQrConnection: Model<IWhatsAppQrConnection> =
  (mongoose.models.WhatsAppQrConnection as
    Model<IWhatsAppQrConnection> | undefined) ??
  mongoose.model<IWhatsAppQrConnection>(
    "WhatsAppQrConnection",
    WhatsAppQrConnectionSchema,
  );

export default WhatsAppQrConnection;
