import type { NextFunction, Request, Response } from "express";
import { Organization } from "../models/Organization.js";

export async function requireActiveSupportOrganization(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const auth = req.authUser;

    if (!auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    // Super Admin manages tickets across all organizations.
    if (auth.role === "super-admin") {
      next();
      return;
    }

    if (!auth.organizationId) {
      res.status(403).json({
        success: false,
        message: "Organization access required",
      });
      return;
    }

    const organization = await Organization.findById(
      auth.organizationId,
    ).select("status");

    if (!organization || organization.status !== "active") {
      res.status(403).json({
        success: false,
        message: "Organization is not active",
      });
      return;
    }

    next();
  } catch (error) {
    console.error("Support authorization error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to verify organization access",
    });
  }
}

export function requireSupportWriteAccess(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const role = req.authUser?.role;

  if (
    role !== "super-admin" &&
    role !== "organization-admin" &&
    role !== "campaign-manager"
  ) {
    res.status(403).json({
      success: false,
      message: "You do not have permission to modify support tickets",
    });
    return;
  }

  next();
}
