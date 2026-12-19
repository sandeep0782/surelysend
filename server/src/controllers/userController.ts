import { logActivity } from "../services/activityLogService.js";
import type { Request, Response } from "express";
import mongoose from "mongoose";
import argon2 from "argon2";
import { z } from "zod";

import { User } from "../models/User";
import { Organization } from "../models/Organization";

const roles = [
  "super-admin",
  "organization-admin",
  "campaign-manager",
  "viewer",
] as const;

const userSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),
    email: z.email("Enter a valid email address"),
    phone: z.string().trim().optional().default(""),
    password: z.string().min(12, "Password must be at least 12 characters"),
    role: z.enum(roles),
    organization: z.union([z.string(), z.null()]).optional(),
  })
  .strict();

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    email: z.email().optional(),
    phone: z.string().trim().optional(),
    role: z.enum(roles).optional(),
    organization: z.union([z.string(), z.null()]).optional(),
  })
  .strict();

const statusSchema = z
  .object({
    status: z.enum(["inactive", "active", "suspended"]),
  })
  .strict();

function isValidId(id: string) {
  return mongoose.isValidObjectId(id);
}

async function validateOrganization(
  role: string,
  organizationId?: string | null,
) {
  if (role === "super-admin") {
    if (organizationId) {
      return { error: "Super Admin cannot belong to an organization." };
    }

    return { organization: null };
  }

  if (!organizationId || !isValidId(organizationId)) {
    return { error: "A valid organization is required." };
  }

  const organization = await Organization.findById(organizationId);

  if (!organization) {
    return { error: "Organization not found." };
  }

  if (organization.status !== "active") {
    return { error: "Organization must be active to assign users." };
  }

  return { organization: organization._id };
}

export async function listUsers(req: Request, res: Response) {
  try {
    const users = await User.find()
      .select("-passwordHash")
      .populate("organization", "name slug status")
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      users,
      total: users.length,
    });
  } catch (error) {
    console.error("List users error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch users",
    });
  }
}

export async function createUser(req: Request, res: Response) {
  try {
    const parsed = userSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid user data",
        errors: z.flattenError(parsed.error),
      });
    }

    const { password, ...data } = parsed.data;

    const existingUser = await User.findOne({
      email: data.email.toLowerCase(),
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "A user with this email already exists.",
      });
    }

    const validation = await validateOrganization(data.role, data.organization);

    if ("error" in validation) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const user = await User.create({
      name: data.name,
      email: data.email.toLowerCase(),
      phone: data.phone,
      passwordHash,
      role: data.role,
      organization: validation.organization,
      status: "inactive",
    });

    if (req.authUser?.id) {
      await logActivity({
        actorId: req.authUser.id,
        action: "user.created",
        resourceType: "user",
        resourceId: String(user._id),
        description: `Created user ${user.name}`,
        changes: {
          name: user.name,
          role: user.role,
          status: user.status,
        },
      });
    }

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      user: user.toObject({
        transform: (_doc, ret) => {
          delete (ret as Record<string, unknown>).passwordHash;
          return ret;
        },
      }),
    });
  } catch (error) {
    console.error("Create user error:", error);

    if (
      error instanceof mongoose.mongo.MongoServerError &&
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "A user with this email already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create user",
    });
  }
}


// Super Admin only: password reset for organization users.
export async function resetUserPassword(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const parsed = z.object({
      password: z.string().min(12).max(128),
    }).strict().safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 12 to 128 characters.",
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Platform Super Admin passwords cannot be reset here.
    if (user.role === "super-admin" || !user.organization) {
      return res.status(403).json({
        success: false,
        message: "Only organization user passwords can be reset here.",
      });
    }

    const newHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
    });

    // passwordHash has select:false, so update it explicitly.
    await User.updateOne(
      { _id: user._id },
      { $set: { passwordHash: newHash } },
    );

    if (req.authUser?.id) {
      try {
        await logActivity({
          actorId: req.authUser.id,
          action: "user.password_reset",
          resourceType: "user",
          resourceId: String(user._id),
          description: `Reset password for user ${user.name}`,
          changes: {
            passwordReset: true,
          },
        });
      } catch (auditError) {
        console.error("Password reset audit error:", auditError);
      }
    }

    return res.json({
      success: true,
      message: "Password reset successfully.",
    });
  } catch (error) {
    console.error("Reset user password error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to reset password.",
    });
  }
}

export async function getUser(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(id)
      .select("-passwordHash")
      .populate("organization", "name slug status");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.json({ success: true, user });
  } catch (error) {
    console.error("Get user error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch user",
    });
  }
}

export async function updateUser(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const parsed = updateUserSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid user data",
        errors: z.flattenError(parsed.error),
      });
    }

    const existing = await User.findById(id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const data = parsed.data;

    const before = {
      name: existing.name,
      email: existing.email,
      phone: existing.phone,
      role: existing.role,
      organization: existing.organization?.toString() ?? null,
    };

    const role = data.role ?? existing.role;
    const organizationId =
      data.organization !== undefined
        ? data.organization
        : (existing.organization?.toString() ?? null);

    const validation = await validateOrganization(role, organizationId);

    if ("error" in validation) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    existing.name = data.name ?? existing.name;
    existing.email = data.email ?? existing.email;
    existing.phone = data.phone ?? existing.phone;
    existing.role = role;
    existing.organization = validation.organization ?? null;

    await existing.save();

    const user = await User.findById(id)
      .select("-passwordHash")
      .populate("organization", "name slug status");

    const after = {
      name: existing.name,
      email: existing.email,
      phone: existing.phone,
      role: existing.role,
      organization: existing.organization?.toString() ?? null,
    };

    const changes: Record<string, unknown> = {};

    for (const key of Object.keys(before) as Array<keyof typeof before>) {
      if (before[key] !== after[key]) {
        changes[key] = { from: before[key], to: after[key] };
      }
    }

    if (Object.keys(changes).length && req.authUser?.id) {
      await logActivity({
        actorId: req.authUser.id,
        action: "user.updated",
        resourceType: "user",
        resourceId: id,
        description: `Updated user ${existing.name}`,
        changes,
      });
    }

    return res.json({
      success: true,
      message: "User updated successfully",
      user,
    });
  } catch (error) {
    console.error("Update user error:", error);

    if (
      error instanceof mongoose.mongo.MongoServerError &&
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "A user with this email already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update user",
    });
  }
}

export async function changeUserStatus(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const parsed = statusSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid status",
      });
    }

    const previousUser = await User.findById(id);

    const user = await User.findByIdAndUpdate(
      id,
      { status: parsed.data.status },
      { returnDocument: "after", runValidators: true },
    )
      .select("-passwordHash")
      .populate("organization", "name slug status");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (
      req.authUser?.id &&
      previousUser &&
      previousUser.status !== user.status
    ) {
      await logActivity({
        actorId: req.authUser.id,
        action: "user.status_changed",
        resourceType: "user",
        resourceId: id,
        description: `Changed status of user ${user.name}`,
        changes: {
          status: {
            from: previousUser.status,
            to: user.status,
          },
        },
      });
    }

    return res.json({
      success: true,
      message: "User status updated successfully",
      user,
    });
  } catch (error) {
    console.error("Change user status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to change user status",
    });
  }
}

export async function deleteUser(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.status === "active") {
      return res.status(409).json({
        success: false,
        message: "Active users cannot be deleted. Deactivate them first.",
      });
    }

    await User.findByIdAndDelete(id);

    if (req.authUser?.id) {
      await logActivity({
        actorId: req.authUser.id,
        action: "user.deleted",
        resourceType: "user",
        resourceId: id,
        description: `Deleted user ${user.name}`,
        changes: {
          name: user.name,
          role: user.role,
        },
      });
    }

    return res.json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error("Delete user error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete user",
    });
  }
}
