import { Router } from "express";

import { authenticateUser } from "../middleware/authMiddleware.js";

import {
  requireActiveSupportOrganization,
  requireSupportWriteAccess,
} from "../middleware/supportTicketAccess.js";

import {
  createTicket,
  listTickets,
  getTicket,
  addTicketMessage,
  updateTicket,
} from "../controllers/supportTicketController.js";

const router = Router();

router.use(authenticateUser);
router.use(requireActiveSupportOrganization);

// Create tickets: Super Admin, Organization Admin, Campaign Manager
router.post("/", requireSupportWriteAccess, createTicket);

// View tickets: all authenticated permitted roles, including Viewer
router.get("/", listTickets);
router.get("/:id", getTicket);

// Reply: Super Admin, Organization Admin, Campaign Manager
router.post("/:id/messages", requireSupportWriteAccess, addTicketMessage);

// Administrative changes: Super Admin only (controller enforces this)
router.patch("/:id", updateTicket);

export default router;
