import { Router } from "express";

import {
  verifyWhatsAppWebhook,
  receiveWhatsAppWebhook,
} from "../controllers/whatsAppWebhookController";

const router = Router();

// Meta webhook verification
router.get("/", verifyWhatsAppWebhook);

// Receive incoming messages and delivery statuses
router.post("/", receiveWhatsAppWebhook);

export default router;
