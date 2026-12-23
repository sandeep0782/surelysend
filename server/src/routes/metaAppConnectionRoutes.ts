import { Router } from "express";

import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware";

import {
  listMetaAppConnections,
  getMetaAppConnection,
  createMetaAppConnection,
  rotateMetaAppSecret,
  rotateMetaWebhookToken,
  updateMetaAppConnection,
  configureMetaDiscoveryToken,
} from "../controllers/metaAppConnectionController";

const router = Router();

router.use(authenticateUser);
router.use(requireSuperAdmin);

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.get("/", listMetaAppConnections);
router.get("/:id", getMetaAppConnection);
router.post("/", createMetaAppConnection);

router.patch("/:id/app-secret", rotateMetaAppSecret);
router.post("/:id/rotate-webhook-token", rotateMetaWebhookToken);

router.patch("/:id", updateMetaAppConnection);

router.patch("/:id/discovery-token", configureMetaDiscoveryToken);

export default router;
