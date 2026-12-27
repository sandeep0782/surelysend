import type { Request, Response, NextFunction } from "express";
import { allowsTenantRoute, type TenantModule } from "./tenantRoutePolicy.js";
import { logActivity } from "../services/activityLogService.js";

export function tenantRouteAccess(module: TenantModule) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.authUser;
    if (!user || !allowsTenantRoute(module, user.role, user.organizationId, req.method, req.path)) {
      res.status(user ? 403 : 401).json({ success: false, message: "Organization or action access denied." });
      return;
    }
    if (user.role !== "super-admin" && !["GET", "HEAD"].includes(req.method)) {
      const path = req.path;
      res.once("finish", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          void logActivity({ actorId: user.id, action: "organization."+module+"."+req.method.toLowerCase(),
            resourceType: module, resourceId: user.organizationId || "",
            description: "Organization workspace action", changes: { path, organizationId: user.organizationId } });
        }
      });
    }
    next();
  };
}
