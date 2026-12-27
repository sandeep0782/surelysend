import { addCampaignAudienceSelection } from "../controllers/campaignFromContactsController";
import { getOrganizationCampaignExecutionPreview } from "../controllers/organizationCampaignExecutionPreviewController";
import { Router } from "express";
import { authenticateUser } from "../middleware/authMiddleware";
import { listOrganizationCampaigns, createOrganizationCampaign, getOrganizationCampaign, listOrganizationCampaignRecipients } from "../controllers/organizationCampaignController";


import type { Request, Response, NextFunction } from "express";
import Campaign from "../models/Campaign";
import { Types } from "mongoose";
import CampaignRun from "../models/CampaignRun";
import { addCampaignRecipients } from "../controllers/campaignRecipientController";
import { triggerCampaign } from "../controllers/campaignTriggerController";
import { controlQrCampaign } from "../controllers/qrCampaignControlController";
import { getCampaignReport } from "../controllers/campaignReportController";
import { updateCampaign, deleteCampaign } from "../controllers/campaignController";
import { listCampaignRunRecipients } from "../controllers/campaignRunRecipientReportController";

async function authorizeOrganizationTrigger(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const user = req.authUser;

  if (
    !user?.organizationId ||
    !["organization-admin", "campaign-manager"].includes(user.role)
  ) {
    res.status(403).json({
      success: false,
      message: "Campaign execution permission required.",
    });
    return;
  }

  const id = String(req.params.id);

  if (!Types.ObjectId.isValid(id)) {
    res.status(400).json({
      success: false,
      message: "Invalid campaign ID.",
    });
    return;
  }

  try {
    const campaign = await Campaign.findOne({
      _id: id,
      organization: user.organizationId,
    }).select("_id status organization").lean();

    if (!campaign) {
      res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
      return;
    }

    if (!["draft", "completed", "failed"].includes(campaign.status)) {
      res.status(409).json({
        success: false,
        message: "Only draft, completed, or failed campaigns can be started.",
      });
      return;
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      organization: campaign.organization,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      res.status(409).json({
        success: false,
        message: "Campaign already has an active run.",
      });
      return;
    }

    next();
  } catch (error) {
    console.error("[ORG CAMPAIGN TRIGGER AUTH ERROR]", error);
    res.status(500).json({
      success: false,
      message: "Unable to authorize campaign execution.",
    });
  }
}


async function authorizeRecipientCreation(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const user = req.authUser;

  if (
    !user ||
    !user.organizationId ||
    !["organization-admin", "campaign-manager"].includes(user.role)
  ) {
    res.status(403).json({
      success: false,
      message: "Recipient management permission required.",
    });
    return;
  }

  const id = String(req.params.id);

  if (!Types.ObjectId.isValid(id)) {
    res.status(400).json({
      success: false,
      message: "Invalid campaign ID.",
    });
    return;
  }

  try {
    const campaign = await Campaign.findOne({
      _id: id,
      organization: user.organizationId,
    }).select("_id status organization").lean();

    if (!campaign) {
      res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
      return;
    }

    if (campaign.status !== "draft") {
      res.status(409).json({
        success: false,
        message: "Recipients can only be added to draft campaigns.",
      });
      return;
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      organization: campaign.organization,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      res.status(409).json({
        success: false,
        message: "Campaign has an active run.",
      });
      return;
    }

    next();
  } catch (error) {
    console.error("[ORG RECIPIENT AUTH ERROR]", error);
    res.status(500).json({
      success: false,
      message: "Unable to authorize recipient changes.",
    });
  }
}


import multer from "multer";
import { importCampaignRecipients } from "../controllers/campaignImportController";
import { addCampaignFromContacts } from "../controllers/campaignFromContactsController";
import {
  updateCampaignRecipient,
  deleteCampaignRecipient,
} from "../controllers/campaignRecipientController";

const recipientUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!/\.(csv|xlsx)$/i.test(file.originalname)) {
      cb(new Error("Only CSV and XLSX files are supported."));
      return;
    }
    cb(null, true);
  },
});


async function authorizeOrganizationReport(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const user = req.authUser;

  if (
    !user?.organizationId ||
    !["organization-admin", "campaign-manager", "viewer"].includes(user.role)
  ) {
    res.status(403).json({
      success: false,
      message: "Organization access required.",
    });
    return;
  }

  const id = String(req.params.id);

  if (!Types.ObjectId.isValid(id)) {
    res.status(400).json({
      success: false,
      message: "Invalid campaign ID.",
    });
    return;
  }

  try {
    const campaign = await Campaign.exists({
      _id: id,
      organization: user.organizationId,
    });

    if (!campaign) {
      res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
      return;
    }

    next();
  } catch (error) {
    console.error("[ORG CAMPAIGN REPORT AUTH ERROR]", error);
    res.status(500).json({
      success: false,
      message: "Unable to authorize campaign report.",
    });
  }
}


async function authorizeOrganizationEdit(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const user = req.authUser;

  if (
    !user?.organizationId ||
    !["organization-admin", "campaign-manager"].includes(user.role)
  ) {
    res.status(403).json({
      success: false,
      message: "Campaign editing permission required.",
    });
    return;
  }

  const id = String(req.params.id);

  if (!Types.ObjectId.isValid(id)) {
    res.status(400).json({
      success: false,
      message: "Invalid campaign ID.",
    });
    return;
  }

  try {
    const campaign = await Campaign.findOne({
      _id: id,
      organization: user.organizationId,
    }).select("_id status organization").lean();

    if (!campaign) {
      res.status(404).json({
        success: false,
        message: "Campaign not found.",
      });
      return;
    }

    if (!["draft", "completed", "failed"].includes(campaign.status)) {
      res.status(409).json({
        success: false,
        message: "Campaign cannot be edited in its current status.",
      });
      return;
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      organization: campaign.organization,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      res.status(409).json({
        success: false,
        message: "Campaign has an active run.",
      });
      return;
    }

    next();
  } catch (error) {
    console.error("[ORG CAMPAIGN EDIT AUTH ERROR]", error);
    res.status(500).json({
      success: false,
      message: "Unable to authorize campaign editing.",
    });
  }
}

const router = Router();

router.use(authenticateUser);

router.get("/", listOrganizationCampaigns);
router.post("/", createOrganizationCampaign);
router.get("/:id", getOrganizationCampaign);
router.get("/:id/execution-preview", getOrganizationCampaignExecutionPreview);
router.get("/:id/reports", authorizeOrganizationReport, getCampaignReport);
router.patch("/:id", authorizeOrganizationEdit, updateCampaign);
router.delete("/:id", deleteCampaign);
router.get("/:id/runs/:runId/recipients", authorizeOrganizationReport, listCampaignRunRecipients);
router.post("/:id/trigger", authorizeOrganizationTrigger, triggerCampaign);
router.post("/:id/control/:action", controlQrCampaign);
router.get("/:id/recipients", listOrganizationCampaignRecipients);
router.post("/:id/recipients", authorizeRecipientCreation, addCampaignRecipients);
router.post("/:id/recipients/audience-selection", authorizeRecipientCreation, addCampaignAudienceSelection);
router.post(
  "/:id/recipients/import",
  authorizeRecipientCreation,
  recipientUpload.single("file"),
  importCampaignRecipients,
);

router.post(
  "/:id/recipients/from-contacts",
  authorizeRecipientCreation,
  addCampaignFromContacts,
);

router.patch(
  "/:id/recipients/:recipientId",
  authorizeRecipientCreation,
  updateCampaignRecipient,
);

router.delete(
  "/:id/recipients/:recipientId",
  authorizeRecipientCreation,
  deleteCampaignRecipient,
);

export default router;
