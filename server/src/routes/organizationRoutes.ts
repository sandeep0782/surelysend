import { Router } from "express";

import {
  listOrganizations,
  createOrganization,
  getOrganization,
  updateOrganization,
  deleteOrganization,
  changeOrganizationStatus,
} from "../controllers/organizationController.js";
import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware.js";

const router = Router();

router.use(authenticateUser, requireSuperAdmin);

// Get all organizations
router.get("/", listOrganizations);

// Create a new organization
router.post("/", createOrganization);

// Get a single organization
router.get("/:id", getOrganization);

router.patch("/:id/status", changeOrganizationStatus);

// Update an organization
router.patch("/:id", updateOrganization);

// Delete an organization
router.delete("/:id", deleteOrganization);

export default router;
