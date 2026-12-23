import { Router } from "express";

import {
  verifyWhatsAppWebhook,
  verifyMetaAppWebhook,
  receiveWhatsAppWebhook,
} from "../controllers/whatsAppWebhookController";

const router = Router();

// Meta webhook verification
router.get("/", verifyWhatsAppWebhook);

// Receive incoming messages and delivery statuses
router.post("/", receiveWhatsAppWebhook);

// Customer-owned Meta App webhooks.
router.get("/:webhookKey", verifyMetaAppWebhook);
router.post("/:webhookKey", receiveWhatsAppWebhook);

export default router;
