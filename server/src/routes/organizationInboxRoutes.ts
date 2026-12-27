import { Router, type Request, type Response, type NextFunction } from "express";
import WhatsAppAccount from "../models/WhatsAppAccount";
import {
  listInboxConversations,
  getInboxMessages,
  markInboxConversationRead,
  replyToInboxConversation,
} from "../controllers/whatsAppInboxController";
import { sendInboxTemplate } from "../controllers/whatsAppInboxTemplateController";
import { authenticateUser } from "../middleware/authMiddleware";

const router = Router();

router.use(authenticateUser);

router.use((req: Request, res: Response, next: NextFunction) => {
  const user = req.authUser;

  if (
    !user ||
    !["organization-admin", "campaign-manager", "viewer"].includes(user.role) ||
    !user.organizationId
  ) {
    res.status(403).json({
      success: false,
      message: "Organization access required.",
    });
    return;
  }

  next();
});

function requireInboxSender(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (
    !req.authUser ||
    !["organization-admin", "campaign-manager"].includes(req.authUser.role)
  ) {
    res.status(403).json({
      success: false,
      message: "You do not have permission to send WhatsApp messages.",
    });
    return;
  }

  next();
}

router.get("/accounts", async (req: Request, res: Response) => {
  try {
    const accounts = await WhatsAppAccount.find({
      organization: req.authUser!.organizationId,
      isActive: true,
    })
      .select(
        "_id name displayPhoneNumber status isActive organization webhookSubscribed"
      )
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, accounts, total: accounts.length });
  } catch (error) {
    console.error("[ORG INBOX ACCOUNTS]", error);
    res.status(500).json({
      success: false,
      message: "Unable to load WhatsApp accounts.",
    });
  }
});

router.get("/conversations", listInboxConversations);
router.get("/conversations/:contactWaId/messages", getInboxMessages);
router.patch("/conversations/:contactWaId/read", requireInboxSender, markInboxConversationRead);
router.post("/conversations/:contactWaId/reply", requireInboxSender, replyToInboxConversation);
router.post("/conversations/:contactWaId/send-template", requireInboxSender, sendInboxTemplate);

export default router;
