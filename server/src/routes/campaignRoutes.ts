import { listCampaignRunRecipients } from "../controllers/campaignRunRecipientReportController";
import { getCampaignReport } from "../controllers/campaignReportController";
import { Router } from "express";

import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware";

import {
  createCampaign,
  listCampaigns,
  getCampaign,
  updateCampaign,
  deleteCampaign,
} from "../controllers/campaignController";

import {
  addCampaignRecipients,
  listCampaignRecipients,
  updateCampaignRecipient,
  deleteCampaignRecipient,
} from "../controllers/campaignRecipientController";

import multer from "multer";
import { importCampaignRecipients } from "../controllers/campaignImportController";
import {
  triggerCampaign,
  getAdminCloudCampaignExecutionPreview,
} from "../controllers/campaignTriggerController";
import { controlQrCampaign } from "../controllers/qrCampaignControlController";
import {
  addCampaignFromContacts,
  addCampaignAudienceSelection,
} from "../controllers/campaignFromContactsController";
import { suppressWhatsAppNumber } from "../controllers/whatsAppSuppressionController";
const router = Router();

// All campaign routes require Super Admin access.
router.use(authenticateUser, requireSuperAdmin);

// Organization-wide WhatsApp opt-out
router.post("/suppress", suppressWhatsAppNumber);

// Campaign list
router.get("/", listCampaigns);

const upload = multer({ storage: multer.memoryStorage() });

router.post(
  "/:id/recipients/import",
  upload.single("file"),
  importCampaignRecipients,
);

router.post("/:id/recipients/from-contacts", addCampaignFromContacts);

router.post(
  "/:id/recipients/audience-selection",
  addCampaignAudienceSelection
);

router.get(
  "/:id/execution-preview",
  getAdminCloudCampaignExecutionPreview,
);

router.post("/:id/trigger", triggerCampaign);
router.post("/:id/control/:action", controlQrCampaign);

// Campaign details
router.get("/:id/runs/:runId/recipients", listCampaignRunRecipients);
router.get("/:id/reports", getCampaignReport);

router.patch("/:id", updateCampaign);
router.delete("/:id", deleteCampaign);

router.get("/:id", getCampaign);

// Campaign recipients list
router.get("/:id/recipients", listCampaignRecipients);

// Add campaign recipients
router.post("/:id/recipients", addCampaignRecipients);
router.patch("/:id/recipients/:recipientId", updateCampaignRecipient);
router.delete("/:id/recipients/:recipientId", deleteCampaignRecipient);

// Create draft campaign
router.post("/", createCampaign);

export default router;
