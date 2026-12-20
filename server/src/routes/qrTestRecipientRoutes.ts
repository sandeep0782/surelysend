import { Router } from "express";
import { authenticateUser } from "../middleware/authMiddleware.js";
import {
  getQrTestRecipient,
  listEligibleQrTestContacts,
  updateQrTestRecipient,
  deleteQrTestRecipient,
} from "../controllers/qrTestRecipientController.js";

const router = Router();

router.use(authenticateUser);

router.use((req, res, next) => {
  if (
    req.authUser?.role !== "super-admin" &&
    req.authUser?.role !== "organization-admin"
  ) {
    res.status(403).json({
      success: false,
      message: "Admin access required",
    });
    return;
  }
  next();
});

router.get("/eligible-contacts", listEligibleQrTestContacts);
router.get("/", getQrTestRecipient);
router.patch("/", updateQrTestRecipient);
router.delete("/", deleteQrTestRecipient);

export default router;
