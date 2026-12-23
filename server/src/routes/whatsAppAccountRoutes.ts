import { getMetaBusinessDetails } from "../controllers/metaBusinessDiscoveryController";
import { listApprovedTemplates } from "../controllers/whatsAppTemplateController";
import { Router } from "express";

import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware";

import {
  listWhatsAppAccounts,
  getWhatsAppAccount,
  createWhatsAppAccount,
  updateWhatsAppAccount,
  changeWhatsAppAccountStatus,
  deleteWhatsAppAccount,
  verifyWhatsAppAccount,
  syncWhatsAppWebhook,
  connectAccountUsingDiscoveryToken,
} from "../controllers/whatsAppAccountController";

const router = Router();

// All WhatsApp Account routes require Super Admin access.
router.use(authenticateUser);

router.get("/:id/templates", listApprovedTemplates);

router.use(requireSuperAdmin);
// List accounts, optionally filtered by organization.
router.get("/", listWhatsAppAccounts);

router.get("/meta-discovery", getMetaBusinessDetails);

// Create a new WhatsApp account.
router.post("/", createWhatsAppAccount);

// Verify Meta WhatsApp connection.
router.post("/:id/verify", verifyWhatsAppAccount);

// Sync webhook subscription with Meta and MongoDB.
router.post("/:id/sync-webhook", syncWhatsAppWebhook);
router.post("/:id/connect-from-discovery", requireSuperAdmin, connectAccountUsingDiscoveryToken);


// Get a specific WhatsApp account.
router.get("/:id", getWhatsAppAccount);

// Update account information.
router.patch("/:id", updateWhatsAppAccount);

// Change account status.
router.patch("/:id/status", changeWhatsAppAccountStatus);

// Delete a disconnected or pending account.
router.delete("/:id", deleteWhatsAppAccount);

export default router;
