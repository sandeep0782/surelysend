import { rateLimit } from "express-rate-limit";

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes.",
  },
});

import { Router } from "express";

import { login, logout, getMe } from "../controllers/authController";
import { getProfilePhoto, updateProfilePhoto } from "../controllers/profilePhotoController";

import { authenticateUser } from "../middleware/authMiddleware";

const router = Router();

// Public login endpoint
router.post("/login", loginRateLimiter, login);

// Authenticated endpoints
router.post("/logout", authenticateUser, logout);
router.get("/me", authenticateUser, getMe);
router.get("/me/photo", authenticateUser, getProfilePhoto);
router.put("/me/photo", authenticateUser, updateProfilePhoto);

export default router;
