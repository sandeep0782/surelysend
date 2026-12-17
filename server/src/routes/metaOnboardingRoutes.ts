import { Router } from "express";
import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware.js";

const router = Router();

router.use(authenticateUser, requireSuperAdmin);

router.get("/status", (_req, res) => {
  res.status(200).json({
    success: true,
    module: "meta-embedded-signup",
    message: "Meta onboarding module is ready",
  });
});

export default router;
