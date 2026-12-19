import { logActivity } from "../services/activityLogService.js";
import type { Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Organization } from "../models/Organization";
import { MetaBusinessPortfolio } from "../models/MetaBusinessPortfolio";
import WhatsAppAccount from "../models/WhatsAppAccount";

// ============================================================
// VALIDATION
// ============================================================

// Status is intentionally excluded.
// New organizations always start as inactive.
// Status changes use a separate endpoint.

const organizationSchema = z
  .object({
    name: z.string().trim().min(2, "Name must contain at least 2 characters"),

    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid organization slug"),

    email: z.email("Invalid email address"),

    phone: z.string().trim().optional().default(""),

    website: z
      .union([z.url(), z.literal("")])
      .optional()
      .default(""),

    address: z.string().trim().optional().default(""),
  })
  .strict();

const updateOrganizationSchema = organizationSchema.partial().strict();

const changeStatusSchema = z
  .object({
    status: z.enum(["inactive", "active", "suspended"]),
  })
  .strict();

// ============================================================
// ERROR HANDLER
// ============================================================

function handleError(error: unknown, res: Response) {
  if (error instanceof z.ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: z.flattenError(error),
    });
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      success: false,
      message: "Database validation failed",
      errors: error.message,
    });
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    return res.status(409).json({
      success: false,
      message: "Organization slug already exists",
    });
  }

  console.error("Organization API error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

// ============================================================
// GET ALL ORGANIZATIONS
// GET /api/organizations
// ============================================================

export async function listOrganizations(_req: Request, res: Response) {
  try {
    const organizations = await Organization.find()
      .sort({ createdAt: -1 })
      .lean();

    const [portfolios, accounts] = await Promise.all([
      MetaBusinessPortfolio.find()
        .select("organizationId")
        .lean(),
      WhatsAppAccount.find()
        .select("organization status isActive")
        .lean(),
    ]);

    const linkedPortfolioIds = new Set(
      portfolios.map((item) => String(item.organizationId)),
    );

    const accountsByOrganization = new Map<string, typeof accounts>();

    for (const account of accounts) {
      const key = String(account.organization);
      const existing = accountsByOrganization.get(key) ?? [];
      existing.push(account);
      accountsByOrganization.set(key, existing);
    }

    const organizationsWithConnections = organizations.map((org) => {
      const id = String(org._id);
      const orgAccounts = accountsByOrganization.get(id) ?? [];

      const whatsappStatus = orgAccounts.some(
        (account) => account.status === "connected" && account.isActive,
      )
        ? "connected"
        : orgAccounts.some((account) => account.status === "error")
          ? "error"
          : orgAccounts.some((account) => account.status === "pending")
            ? "pending"
            : "disconnected";

      return {
        ...org,
        metaPortfolioConnected: linkedPortfolioIds.has(id),
        whatsappStatus,
      };
    });

    return res.status(200).json({
      success: true,
      organizations: organizationsWithConnections,
      total: organizationsWithConnections.length,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// ============================================================
// CREATE ORGANIZATION
// POST /api/organizations
// ============================================================

export async function createOrganization(req: Request, res: Response) {
  try {
    const parsed = organizationSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization data",
        errors: z.flattenError(parsed.error),
      });
    }

    const existing = await Organization.findOne({
      slug: parsed.data.slug,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Organization slug already exists",
      });
    }

    // Every new organization starts as inactive.
    const organization = await Organization.create({
      ...parsed.data,
      status: "inactive",
    });

    if (req.authUser?.id) {
      await logActivity({
        actorId: req.authUser.id,
        action: "organization.created",
        resourceType: "organization",
        resourceId: String(organization._id),
        description: `Created organization ${organization.name}`,
        changes: {
          name: organization.name,
          slug: organization.slug,
          status: organization.status,
        },
      });
    }

    return res.status(201).json({
      success: true,
      message: "Organization created successfully",
      organization,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// ============================================================
// GET ORGANIZATION BY ID
// GET /api/organizations/:id
// ============================================================

export async function getOrganization(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID",
      });
    }

    const organization = await Organization.findById(id).lean();

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }

    return res.status(200).json({
      success: true,
      organization,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// ============================================================
// UPDATE ORGANIZATION
// PATCH /api/organizations/:id
// ============================================================

export async function updateOrganization(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID",
      });
    }

    const parsed = updateOrganizationSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization data",
        errors: z.flattenError(parsed.error),
      });
    }

    if (Object.keys(parsed.data).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No fields provided for update",
      });
    }

    const previousOrganization = await Organization.findById(id);

    const organization = await Organization.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }

    if (req.authUser?.id && previousOrganization) {
      const changes: Record<string, unknown> = {};

      const allowedFields = [
        "name",
        "slug",
        "email",
        "phone",
        "website",
        "address",
      ] as const;

      for (const key of allowedFields) {
        if (parsed.data[key] === undefined) continue;

        const before = previousOrganization[key];
        const after = organization[key];

        if (before !== after) {
          changes[key] = { from: before, to: after };
        }
      }

      if (Object.keys(changes).length > 0) {
        await logActivity({
          actorId: req.authUser.id,
          action: "organization.updated",
          resourceType: "organization",
          resourceId: id,
          description: `Updated organization ${organization.name}`,
          changes,
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Organization updated successfully",
      organization,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// ============================================================
// CHANGE ORGANIZATION STATUS
// PATCH /api/organizations/:id/status
// ============================================================

// IMPORTANT:
// Protect this route with Super Admin authorization
// before exposing the API publicly.

export async function changeOrganizationStatus(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID",
      });
    }

    const parsed = changeStatusSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization status",
        errors: z.flattenError(parsed.error),
      });
    }

    const previousOrganization = await Organization.findById(id);

    const organization = await Organization.findByIdAndUpdate(
      id,
      {
        $set: {
          status: parsed.data.status,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }

    if (
      req.authUser?.id &&
      previousOrganization &&
      previousOrganization.status !== organization.status
    ) {
      await logActivity({
        actorId: req.authUser.id,
        action: "organization.status_changed",
        resourceType: "organization",
        resourceId: id,
        description: `Changed status of organization ${organization.name}`,
        changes: {
          status: {
            from: previousOrganization.status,
            to: organization.status,
          },
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Organization status updated successfully",
      organization,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// ============================================================
// DELETE ORGANIZATION
// DELETE /api/organizations/:id
// ============================================================

export async function deleteOrganization(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID",
      });
    }

    // Temporary safeguard:
    // Only inactive or suspended organizations
    // can be deleted.

    const organization = await Organization.findOneAndDelete({
      _id: id,
      status: {
        $in: ["inactive", "suspended"],
      },
    });

    if (!organization) {
      const existing = await Organization.exists({
        _id: id,
      });

      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Organization not found",
        });
      }

      return res.status(409).json({
        success: false,
        message:
          "Active organizations cannot be deleted. Suspend the organization first.",
      });
    }

    if (req.authUser?.id) {
      await logActivity({
        actorId: req.authUser.id,
        action: "organization.deleted",
        resourceType: "organization",
        resourceId: id,
        description: `Deleted organization ${organization.name}`,
        changes: {
          name: organization.name,
          slug: organization.slug,
          status: organization.status,
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Organization deleted successfully",
    });
  } catch (error) {
    return handleError(error, res);
  }
}
