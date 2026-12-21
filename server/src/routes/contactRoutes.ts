import { bulkOptInContacts } from "../controllers/contactController";
import { exportContacts } from "../controllers/contactExportController";
import { importContacts } from "../controllers/contactImportController";
import { campaignUpload } from "../middleware/campaignUpload";
import { listContacts, createContact, updateContact, deleteContact } from "../controllers/contactController";
import { Router, Request, Response, NextFunction } from "express";
import { authenticateUser, requireSuperAdmin } from "../middleware/authMiddleware";

const router = Router();

router.use(authenticateUser);

// Viewers can read contacts, but cannot modify them.
function requireContactWriteAccess(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const role = req.authUser?.role;

  if (
    role !== "super-admin" &&
    role !== "organization-admin" &&
    role !== "campaign-manager"
  ) {
    res.status(403).json({
      success: false,
      message: "Contact modification access denied",
    });
    return;
  }

  next();
}

// Temporary test endpoint to verify authentication.
router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "Master Contacts API ready",
    role: req.authUser?.role,
    organizationId: req.authUser?.organizationId,
  });
});

router.post(
  "/import",
  requireContactWriteAccess,
  campaignUpload.single("file"),
  importContacts,
);

router.get("/export", requireSuperAdmin, exportContacts);

router.post("/bulk-opt-in", requireSuperAdmin, bulkOptInContacts);
router.get("/", listContacts);
router.post("/", requireContactWriteAccess, createContact);

router.patch("/:id", requireContactWriteAccess, updateContact);
router.delete("/:id", requireContactWriteAccess, deleteContact);

export { requireContactWriteAccess };
export default router;
