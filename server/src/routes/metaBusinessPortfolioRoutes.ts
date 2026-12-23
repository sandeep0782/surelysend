import { Router } from "express";
import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware";
import { fetchAndSaveMetaPortfolio, saveMetaPortfolio, listSetupMetaPortfolios } from "../controllers/metaBusinessPortfolioController";

const router = Router();

router.use(authenticateUser, requireSuperAdmin);

router.get("/", listSetupMetaPortfolios);
router.post("/fetch-and-save", fetchAndSaveMetaPortfolio);
router.post("/save", saveMetaPortfolio);

export default router;
