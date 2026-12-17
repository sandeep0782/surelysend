import { Router } from "express";

import { login, logout, getMe } from "../controllers/authController";

import { authenticateUser } from "../middleware/authMiddleware";

const router = Router();

// Public login endpoint
router.post("/login", login);

// Authenticated endpoints
router.post("/logout", authenticateUser, logout);
router.get("/me", authenticateUser, getMe);

export default router;
