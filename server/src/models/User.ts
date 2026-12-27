import mongoose, { Schema, type Document, type Types } from "mongoose";

export type UserRole =
  | "super-admin"
  | "organization-admin"
  | "campaign-manager"
  | "viewer";

export type UserStatus = "inactive" | "active" | "suspended";

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  profilePhoto?: string;
  passwordHash: string;
  organization: Types.ObjectId | null;
  role: UserRole;
  status: UserStatus;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    profilePhoto: {
      type: String,
      select: false,
      maxlength: 350000,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
    },

    role: {
      type: String,
      enum: ["super-admin", "organization-admin", "campaign-manager", "viewer"],
      required: true,
    },

    status: {
      type: String,
      enum: ["inactive", "active", "suspended"],
      default: "inactive",
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Super Admin must not belong to an organization.
// All other roles must belong to an organization.
userSchema.pre("validate", function () {
  if (this.role === "super-admin") {
    if (this.organization != null) {
      this.invalidate(
        "organization",
        "Super Admin cannot belong to an organization.",
      );
    }
  } else if (!this.organization) {
    this.invalidate("organization", "Organization is required for this role.");
  }
});

export const User =
  (mongoose.models.User as mongoose.Model<IUser> | undefined) ??
  mongoose.model<IUser>("User", userSchema);
