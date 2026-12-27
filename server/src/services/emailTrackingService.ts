import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { EmailEngagementSettings, EmailTrackedLink } from "../models/EmailEngagement.js";
import { EmailCampaignRun, EmailCampaignRunRecipient } from "../models/EmailCampaignModels.js";
const id = /^[a-f0-9]{24}$/;
const lifetime = 90 * 86400000;
export function trackingConfigured() {
  return /^[a-f0-9]{64}$/i.test(process.env.EMAIL_TRACKING_SIGNING_KEY || "");
}
function mac(value: string) {
  return createHmac("sha256", Buffer.from(process.env.EMAIL_TRACKING_SIGNING_KEY!, "hex")).update("surelysend:engagement:v1:" + value).digest("hex");
}
export function signTracking(kind: "open" | "click", org: string, recipient: string, link = "0", until = Date.now() + lifetime) {
  if (!trackingConfigured()) throw new Error("Tracking unavailable");
  const value = [kind, org, recipient, link, until].join(".");
  return value + "." + mac(value);
}
export function verifyTracking(token: string, kind: "open" | "click") {
  if (!trackingConfigured() || token.length > 240) return null;
  const [k, org, recipient, link, expiry, sig, ...rest] = token.split(".");
  if (rest.length || k !== kind || !id.test(org) || !id.test(recipient) ||
      !(kind === "open" ? link === "0" : id.test(link)) || !/^\d{13}$/.test(expiry) ||
      Number(expiry) < Date.now() || !/^[a-f0-9]{64}$/.test(sig)) return null;
  const expected = mac([k, org, recipient, link, expiry].join("."));
  if (!timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) return null;
  return { organization: new Types.ObjectId(org), recipient: new Types.ObjectId(recipient), link };
}
export function safeTrackedUrl(value: string) {
  try {
    if (value.length > 4096 || /[\u0000-\u0020\u007f]/.test(value)) return null;
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        url.pathname.toLowerCase().includes("unsubscribe") ||
        url.pathname.toLowerCase().includes("/email-engagement/")) return null;
    return url.href;
  } catch { return null; }
}
export async function instrumentEmail(html: string, recipient: any, unsubscribeUrl: string) {
  if (!trackingConfigured()) return html;
  const config = await EmailEngagementSettings.findOne({ organization: recipient.organization }).lean();
  if (!config?.opens && !config?.clicks) return html;
  const base = "https://surelysend.com/api/email-engagement/";
  const org = String(recipient.organization), rid = String(recipient._id);
  if (config.clicks) {
    // Parse HTML rather than matching arbitrary attributes or scripts.
    const moduleName = "parse5";
    const parser: any = await import(moduleName);
    const document = parser.parse(html);
    const nodes: any[] = [document];
    let count = 0;
    while (nodes.length) {
      const node = nodes.pop();
      nodes.push(...(node.childNodes || []));
      if (node.tagName !== "a" || count >= 100) continue;
      const href = node.attrs?.find((a: any) => a.name === "href");
      if (!href || href.value === unsubscribeUrl) continue;
      const target = safeTrackedUrl(href.value);
      if (!target) continue;
      const link = await EmailTrackedLink.create({ organization: recipient.organization, recipient: recipient._id, url: target, expiresAt: new Date(Date.now() + lifetime) });
      href.value = base + "click/" + signTracking("click", org, rid, String(link._id));
      count++;
    }
    html = parser.serialize(document);
  }
  if (config.opens) {
    const pixel = '<img src="' + base + "open/" + signTracking("open", org, rid) + '" width="1" height="1" alt="" style="display:block;border:0" />';
    html = /<\/body\s*>/i.test(html) ? html.replace(/<\/body\s*>/i, m => pixel + m) : html + pixel;
  }
  return html;
}
export async function recordEngagement(ref: NonNullable<ReturnType<typeof verifyTracking>>, kind: "open" | "click") {
  const enabled = await EmailEngagementSettings.exists({ organization: ref.organization, [kind === "open" ? "opens" : "clicks"]: true });
  if (!enabled) return;
  const field = kind === "open" ? "openedAt" : "clickedAt";
  await mongoose.connection.transaction(async session => {
    const row = await EmailCampaignRunRecipient.findOneAndUpdate({
      _id: ref.recipient, organization: ref.organization,
      status: { $in: ["sent", "delivered", "processing", "uncertain", "bounced"] }, [field]: null,
    }, { $set: { [field]: new Date() } }, { session, new: true }).lean();
    if (row) await EmailCampaignRun.updateOne({ _id: row.run, organization: ref.organization, mode: "live" },
      { $inc: { [kind === "open" ? "openedCount" : "clickedCount"]: 1 } }, { session });
  });
}
