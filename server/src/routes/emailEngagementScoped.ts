import { Router } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { EmailEngagementSettings, EmailConversationMessage } from "../models/EmailEngagement.js";
import { OrganizationEmailSettings } from "../models/OrganizationEmailSettings.js";
import { EmailCampaignRunRecipient } from "../models/EmailCampaignModels.js";
import { mailboxHost, replyToEmail } from "../services/emailMailboxService.js";
import { trackingConfigured } from "../services/emailTrackingService.js";
const router = Router({ mergeParams: true });
const oid = z.string().regex(/^[a-f0-9]{24}$/i);
const org = (res: any) => res.locals.emailOrganization as Types.ObjectId;
const canConfigure = (role: string) => ["super-admin", "organization-admin"].includes(role);
router.get("/engagement/settings", async (_req, res) => {
  const row = await EmailEngagementSettings.findOne({ organization: org(res) }).select("opens clicks mailboxEnabled lastPollAt pollError").lean();
  const settings = await OrganizationEmailSettings.findOne({ organization: org(res) }).select("smtpHost connectionStatus").lean();
  res.json({ success: true, data: { opens: false, clicks: false, mailboxEnabled: false, ...row,
    trackingAvailable: trackingConfigured(), mailboxAvailable: process.env.EMAIL_IMAP_WORKER_ENABLED === "true" && Boolean(settings && settings.connectionStatus === "verified" && mailboxHost(settings.smtpHost)) } });
});
router.patch("/engagement/settings", async (req, res) => {
  if (!canConfigure(req.authUser!.role)) { res.sendStatus(403); return; }
  const parsed = z.object({ opens: z.boolean(), clicks: z.boolean(), mailboxEnabled: z.boolean() }).strict().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message:"Invalid settings" }); return; }
  const value = parsed.data;
  if ((value.opens || value.clicks) && !trackingConfigured()) { res.status(400).json({ message:"Tracking signing key not configured" }); return; }
  const settings = await OrganizationEmailSettings.findOne({ organization: org(res), connectionStatus: "verified" }).lean();
  const host = settings && mailboxHost(settings.smtpHost);
  if (value.mailboxEnabled && (!host || !settings || process.env.EMAIL_IMAP_WORKER_ENABLED !== "true")) { res.status(400).json({ message:"Configure verified SMTP and server IMAP mapping first" }); return; }
  const old = await EmailEngagementSettings.findOne({ organization: org(res) }).lean();
  const key = value.mailboxEnabled ? host + ":" + settings!.smtpUsername.toLowerCase() : undefined;
  try {
    await EmailEngagementSettings.updateOne({ organization: org(res) }, {
      $set: { ...value, ...(key ? { mailboxKey: key } : {}), ...(old?.mailboxKey !== key ? { uidValidity: "", lastUid: 0 } : {}) },
      ...(!key ? { $unset: { mailboxKey: 1 } } : {}),
    }, { upsert: true, runValidators: true });
    res.json({ success:true, data:value });
  } catch { res.status(409).json({ message:"Mailbox already assigned or settings could not be saved" }); }
});
router.get("/engagement/inbox", async (req, res) => {
  const page = Math.min(10000, Math.max(1, Math.floor(Number(req.query.page) || 1)));
  const filter = { organization: org(res), direction: { $in: ["incoming", "bounce"] } };
  const [messages, total] = await Promise.all([EmailConversationMessage.find(filter).select("-text -mailbox").sort({ receivedAt: -1, _id: -1 }).skip((page-1)*25).limit(25).lean(), EmailConversationMessage.countDocuments(filter)]);
  res.json({ success:true, data:{ messages, total, page } });
});
router.get("/engagement/inbox/:recipient", async (req, res) => {
  const id = oid.safeParse(req.params.recipient);
  if (!id.success) { res.sendStatus(400); return; }
  const recipient = await EmailCampaignRunRecipient.findOne({ organization: org(res), _id: id.data }).select("email name sentAt status").lean();
  if (!recipient) { res.sendStatus(404); return; }
  const messages = await EmailConversationMessage.find({ organization: org(res), recipient: recipient._id }).select("direction address subject text receivedAt status").sort({ receivedAt: -1 }).limit(100).lean();
  res.json({ success:true, data:{ recipient, messages:messages.reverse() } });
});
router.post("/engagement/inbox/:recipient/reply", async (req, res) => {
  const id = oid.safeParse(req.params.recipient), body = z.object({ text:z.string().trim().min(1).max(20000) }).strict().safeParse(req.body);
  if (!id.success || !body.success) { res.sendStatus(400); return; }
  try { await replyToEmail(org(res), id.data, body.data.text, req.authUser!.id); res.json({ success:true, data:true }); }
  catch { res.status(409).json({ message:"Reply unavailable: verify mailbox, consent, suppression, sending limits and connection." }); }
});
export default router;
