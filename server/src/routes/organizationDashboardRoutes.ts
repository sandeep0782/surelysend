import { Router } from "express";
import { authenticateUser } from "../middleware/authMiddleware";
import { getOrganizationDashboard } from "../controllers/organizationDashboardController";
import { getOrganizationCampaignReport } from "../controllers/organizationCampaignReportController";
import { getOrganizationCampaignDrilldown } from "../controllers/organizationCampaignDrilldownController";
import { getOrganizationRunRecipients } from "../controllers/organizationRunRecipientReportController";
import { exportOrganizationRunRecipients } from "../controllers/organizationRunRecipientExportController";

const router = Router();

router.use(authenticateUser);
router.get("/campaign-reports", getOrganizationCampaignReport);
router.get("/campaign-reports/:campaignId", getOrganizationCampaignDrilldown);
router.get("/campaign-reports/:campaignId/runs/:runId/recipients/export", exportOrganizationRunRecipients);
router.get("/campaign-reports/:campaignId/runs/:runId/recipients", getOrganizationRunRecipients);
router.get("/", getOrganizationDashboard);

export default router;
