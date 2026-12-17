import { Router } from "express";
import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware";
import { fetchAndSaveMetaPortfolio, saveMetaPortfolio } from "../controllers/metaBusinessPortfolioController";

const router = Router();

router.use(authenticateUser, requireSuperAdmin);

router.post("/fetch-and-save", fetchAndSaveMetaPortfolio);
router.post("/save", saveMetaPortfolio);

export default router;
