import { Router } from "express";
import { EmailTrackedLink } from "../models/EmailEngagement.js";
import { recordEngagement, safeTrackedUrl, verifyTracking } from "../services/emailTrackingService.js";
const router = Router();
const pixel = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
router.use((_req, res, next) => {
  res.set({"Cache-Control":"no-store, private","Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"cross-origin"});
  next();
});
router.get("/open/:token", async (req, res) => {
  const ref = verifyTracking(req.params.token, "open");
  if (ref && req.method === "GET") try { await recordEngagement(ref, "open"); } catch { /* never expose tracking internals */ }
  res.type("gif").send(pixel);
});
router.get("/click/:token", async (req, res) => {
  const ref = verifyTracking(req.params.token, "click");
  if (!ref) { res.sendStatus(404); return; }
  const link = await EmailTrackedLink.findOne({ _id: ref.link, recipient: ref.recipient, organization: ref.organization, expiresAt: { $gt: new Date() } }).lean();
  const target = link && safeTrackedUrl(link.url);
  if (!target) { res.sendStatus(404); return; }
  if (req.method === "GET") try { await recordEngagement(ref, "click"); } catch { /* link remains usable */ }
  res.redirect(302, target);
});
export default router;
