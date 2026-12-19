import { sendInboxTemplate } from "../controllers/whatsAppInboxTemplateController";
import { Router } from "express";

import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware";

import {
  sendTestWhatsAppMessage,
} from "../controllers/whatsAppMessageController";

import {
  listInboxConversations,
  getInboxMessages,
  markInboxConversationRead,
  replyToInboxConversation,
} from "../controllers/whatsAppInboxController";

const router = Router();

router.use(authenticateUser, requireSuperAdmin);

// Preserve existing template test endpoint.
router.post("/send-test", sendTestWhatsAppMessage);

// WhatsApp Inbox endpoints.
router.get("/conversations", listInboxConversations);

router.get(
  "/conversations/:contactWaId/messages",
  getInboxMessages,
);

router.patch(
  "/conversations/:contactWaId/read",
  markInboxConversationRead,
);

router.post(
  "/conversations/:contactWaId/reply",
  replyToInboxConversation,
);


router.post(
  "/conversations/:contactWaId/send-template",
  sendInboxTemplate,
);

export default router;
