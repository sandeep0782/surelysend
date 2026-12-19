import { Router } from "express";

import {
  listUsers,
  createUser,
  getUser,
  updateUser,
  changeUserStatus,
  resetUserPassword,
  deleteUser,
} from "../controllers/userController";

import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware";

const router = Router();

// All user-management endpoints require Super Admin access.
router.use(authenticateUser, requireSuperAdmin);

router.get("/", listUsers);
router.post("/", createUser);

router.patch("/:id/status", changeUserStatus);
router.patch("/:id/reset-password", resetUserPassword);

router.get("/:id", getUser);
router.patch("/:id", updateUser);
router.delete("/:id", deleteUser);

export default router;
