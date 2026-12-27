import { logActivity } from "../services/activityLogService.js";
import { Organization } from "../models/Organization.js";
import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { User, type UserRole } from "../models/User";

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        role: UserRole;
        organizationId: string | null;
      };
    }
  }
}

export async function authenticateUser(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const token = req.cookies?.access_token;

    if (!token || typeof token !== "string") {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      res.status(500).json({
        success: false,
        message: "Authentication configuration missing",
      });
      return;
    }

    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
    }) as JwtPayload;

    if (typeof decoded.sub !== "string") {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token",
      });
      return;
    }

    const user = await User.findById(decoded.sub);

    if (!user || user.status !== "active") {
      res.status(401).json({
        success: false,
        message: "Account inactive or unavailable",
      });
      return;
    }

    if (user.role !== "super-admin" && (!user.organization ||
      !await Organization.exists({ _id: user.organization, status: "active" }))) {
      res.status(403).json({ success: false, message: "Active organization access required." });
      return;
    }

    req.authUser = {
      id: user.id,
      role: user.role,
      organizationId: user.organization?.toString() ?? null,
    };

    const legacyModules: Record<string, string> = {
      "/api/organization-campaigns": "whatsapp-campaigns",
      "/api/contacts": "contacts",
      "/api/organization-inbox": "inbox",
      "/api/voice-agents": "voice-agents",
      "/api/voice-campaigns": "voice-campaigns",
      "/api/whatsapp-qr-connections": "whatsapp-connections",
      "/api/support/tickets": "support",
    };
    const module = legacyModules[req.baseUrl];
    if (user.role !== "super-admin" && module && ["POST","PATCH","PUT","DELETE"].includes(req.method)) {
      const actorId = user.id;
      const organizationId = String(user.organization);
      const method = req.method.toLowerCase();
      res.once("finish", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          void logActivity({ actorId, action: "organization."+module+"."+method,
            resourceType: module, resourceId: organizationId,
            description: "Organization workspace action", changes: { organizationId } });
        }
      });
    }

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token",
    });
  }
}

export function requireSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.authUser) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });
    return;
  }

  if (req.authUser.role !== "super-admin") {
    res.status(403).json({
      success: false,
      message: "Super Admin access required",
    });
    return;
  }

  next();
}
