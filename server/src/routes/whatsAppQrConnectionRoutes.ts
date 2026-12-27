import { Router } from "express";

import { authenticateUser } from "../middleware/authMiddleware.js";
import { requireActiveSupportOrganization } from "../middleware/supportTicketAccess.js";

import {
  listQrConnections,
  createQrConnection,
  deleteQrConnection,
  startQrConnection,
  getQrConnectionStatus,
  getQrConnectionCode,
  sendQrTestMessage,
  sendQrImageMessage,
} from "../controllers/whatsAppQrConnectionController.js";

const router = Router();

router.use(authenticateUser);
router.use(requireActiveSupportOrganization);

router.get("/", listQrConnections);

router.post("/", (req, res, next) => {
  if (!["super-admin", "organization-admin"].includes(req.authUser?.role ?? "")) {
    res.status(403).json({
      success: false,
      message: "Organization Admin access required",
    });
    return;
  }

  next();
}, createQrConnection);

router.delete("/:id", (req, res, next) => {
  if (!["super-admin", "organization-admin"].includes(req.authUser?.role ?? "")) {
    res.status(403).json({
      success: false,
      message: "Organization Admin access required",
    });
    return;
  }

  next();
}, deleteQrConnection);


router.post("/:id/start", (req, res, next) => {
  if (!["super-admin", "organization-admin"].includes(req.authUser?.role ?? "")) {
    res.status(403).json({
      success: false,
      message: "Organization Admin access required",
    });
    return;
  }

  next();
}, startQrConnection);

router.post("/:id/send-test", (req, res, next) => {
  if (!["super-admin", "organization-admin"].includes(req.authUser?.role ?? "")) {
    res.status(403).json({
      success: false,
      message: "Organization Admin access required",
    });
    return;
  }

  next();
}, sendQrTestMessage);


router.post("/:id/send-image", (req, res, next) => {
  if (!["super-admin", "organization-admin"].includes(req.authUser?.role ?? "")) {
    res.status(403).json({
      success: false,
      message: "Organization Admin access required",
    });
    return;
  }

  next();
}, sendQrImageMessage);

router.get("/:id/status", getQrConnectionStatus);
router.get("/:id/qr", (req,res,next) => {
  if (!["super-admin","organization-admin"].includes(req.authUser?.role || "")) {
    res.status(403).json({success:false,message:"Organization Admin access required."}); return;
  }
  next();
}, getQrConnectionCode);

export default router;
