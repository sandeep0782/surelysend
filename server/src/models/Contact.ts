import mongoose, {
  Schema,
  Document,
  Types,
  Model,
} from "mongoose";

export interface IContact extends Document {
  organization: Types.ObjectId;
  globalContactId?: Types.ObjectId;
  phoneNumber: string;
  name: string;
  email?: string;
  emailOptedIn: boolean;

  voiceConsentStatus: "pending" | "opted_in" | "opted_out";
  voiceConsentSource: string;
  voiceConsentAt: Date | null;

  gender: string;
  city: string;
  state: string;

  subscriptionEnabled: boolean;
  subscriptionStartedAt: Date;
  optedOutAt: Date | null;
  optOutReason: string;
  optOutSource: string;
  consentStatus: string;

  optedIn: boolean;
  optInSource: string;
  optedInAt: Date | null;
  consentApprovedAt: Date | null;


  isActive: boolean;

  createdBy?: Types.ObjectId | null;
  updatedBy?: Types.ObjectId | null;

  createdAt: Date;
  updatedAt: Date;
}

const ContactSchema = new Schema<IContact>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    globalContactId: {
      type: Schema.Types.ObjectId,
      ref: "GlobalContact",
      index: true,
      default: null,
    },

    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      match: /^[1-9]\d{7,14}$/,
    },

    name: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      default: "",
    },

    emailOptedIn: {
      type: Boolean,
      default: false,
    },

    voiceConsentStatus: {
      type: String,
      enum: ["pending", "opted_in", "opted_out"],
      default: "pending",
    },

    voiceConsentSource: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    voiceConsentAt: {
      type: Date,
      default: null,
    },


    gender: {
      type: String,
      trim: true,
      maxlength: 30,
      default: "",
    },
    city: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    state: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },


    subscriptionEnabled: {
      type: Boolean,
      default: true,
    },

    subscriptionStartedAt: {
      type: Date,
      default: Date.now,
    },

    optedOutAt: {
      type: Date,
      default: null,
    },

    optOutReason: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    optOutSource: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },

    optedIn: {
      type: Boolean,
      default: false,
    },

    optInSource: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    optedInAt: {
      type: Date,
      default: null,
    },

    consentApprovedAt: {
      type: Date,
      default: null,
    },

    consentStatus: {
      type: String,
      enum: ["pending", "opted_in", "opted_out"],
      default: "pending",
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

    updatedBy: {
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

// A phone number is unique within an organization.
// Different organizations may store the same number.
ContactSchema.index(
  {
    organization: 1,
    phoneNumber: 1,
  },
  {
    unique: true,
  },
);

ContactSchema.index({
  organization: 1,
  isActive: 1,
  createdAt: -1,
});

// CENTRAL CONTACT SUBSCRIPTION INITIALIZATION
ContactSchema.pre("validate", function () {
  if (!this.isNew) return;

  if (this.consentStatus === "opted_out" || this.optedOutAt) {
    this.subscriptionEnabled = false;
    return;
  }

  if (this.subscriptionEnabled == null) {
    this.subscriptionEnabled = true;
  }

  if (!this.subscriptionStartedAt) {
    this.subscriptionStartedAt = new Date();
  }
});

const Contact: Model<IContact> =
  mongoose.models.Contact ||
  mongoose.model<IContact>("Contact", ContactSchema);

export default Contact;
