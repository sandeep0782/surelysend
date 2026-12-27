import { createEmailUnsubscribeUrl } from "./emailUnsubscribeService.js";
import { processCommunicationOptOutReply } from "./communicationPreferenceService.js";
import { Resolver } from "node:dns/promises";
import { randomUUID } from "node:crypto";
import { EmailConversationMessage, EmailEngagementSettings } from "../models/EmailEngagement.js";
import { OrganizationEmailSettings } from "../models/OrganizationEmailSettings.js";
import { EmailCampaignRunRecipient, EmailSuppression } from "../models/EmailCampaignModels.js";
import { Organization } from "../models/Organization.js";
import { decryptEmailCredential } from "./emailCredentialService.js";
import { requireLiveEmailConfiguration } from "./emailLiveConfiguration.js";
import { createOrganizationSmtpTransport, isPublicIPv4 } from "./emailSmtpService.js";
import Contact from "../models/Contact.js";
import { EmailAudienceContact } from "../models/EmailCampaignModels.js";
import { Types } from "mongoose";
export function mailboxHost(smtpHost: string) {
  // Operator-supplied SMTP-to-IMAP mapping, never arbitrary tenant URLs.
  const entries = (process.env.EMAIL_IMAP_HOST_MAP || "").split(",");
  const pair = entries.map(x => x.trim().toLowerCase().split("=")).find(x => x[0] === smtpHost.toLowerCase());
  const host = pair?.[1];
  return host && /^[a-z0-9.-]+$/.test(host) ? host : null;
}
function messageIds(value: unknown): string[] {
  return (Array.isArray(value) ? value.join(" ") : String(value || "")).match(/<[^<>\s]{1,240}>/g) || [];
}
export async function pollMailbox(config: any) {
  const organization = config.organization;
  const settings = await OrganizationEmailSettings.findOne({ organization, connectionStatus: "verified" }).select("+smtpPasswordEncrypted").lean();
  if (!settings || !settings.smtpPasswordEncrypted || !await Organization.exists({ _id: organization, status: "active" })) throw new Error("Verified mailbox required");
  const host = mailboxHost(settings.smtpHost);
  const mailbox = String(settings.smtpUsername).toLowerCase();
  if (!host || config.mailboxKey !== host + ":" + mailbox) throw new Error("Mailbox configuration changed");
  const addresses = await new Resolver({ timeout: 3000, tries: 2 }).resolve4(host);
  if (!addresses.length || addresses.some(a => !isPublicIPv4(a))) throw new Error("Invalid mailbox address");
  const imapModule = "imapflow", parserModule = "mailparser";
  const { ImapFlow } = await import(imapModule) as any;
  const { simpleParser } = await import(parserModule) as any;
  const client = new ImapFlow({ host: addresses[0], servername: host, port: 993, secure: true,
    tls: { servername: host, rejectUnauthorized: true, minVersion: "TLSv1.2" },
    auth: { user: mailbox, pass: decryptEmailCredential(settings.smtpPasswordEncrypted, String(organization)) },
    logger: false, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 30000 });
  client.on("error", () => {});
  try {
    await client.connect();
    const lock = await client.getMailboxLock("INBOX", { readOnly: true });
    try {
      const validity = String(client.mailbox.uidValidity);
      const end = Number(client.mailbox.uidNext) - 1;
      // On first enable, process future mail only; bounded per poll.
      let cursor = config.uidValidity === validity ? config.lastUid : end;
      if (config.uidValidity !== validity) {
        await EmailEngagementSettings.updateOne({ _id: config._id, mailboxEnabled: true, mailboxKey: config.mailboxKey }, { $set: { uidValidity: validity, lastUid: cursor } });
      }
      if (cursor >= end) return;
      const upper = Math.min(cursor + 25, end);
      for (let uid = cursor + 1; uid <= upper; uid++) {
        if (!await EmailEngagementSettings.exists({ _id: config._id, mailboxEnabled: true, mailboxKey: config.mailboxKey })) break;
        const info = await client.fetchOne(String(uid), { size: true }, { uid: true });
        if (info && info.size <= 1024 * 1024) {
          const item = await client.fetchOne(String(uid), { source: true }, { uid: true });
          if (item?.source) {
            const mail = await simpleParser(item.source, { skipHtmlToText: true, skipTextToHtml: true });
            const from = String(mail.from?.value?.[0]?.address || "").toLowerCase();
            const refs = [...messageIds(mail.inReplyTo), ...messageIds(mail.references)];
            // DSN evidence is advisory. Never interpret a plain-text subject as a bounce.
            const dsn = (mail.attachments || []).find((a: any) => a.contentType === "message/delivery-status");
            let bounce = false, reportedAddress = "";
            if (dsn) {
              const report = dsn.content.toString("utf8");
              bounce = /^Action:\s*failed\s*$/im.test(report) && /^Status:\s*5\./im.test(report);
              reportedAddress = (/^Final-Recipient:\s*rfc822;\s*([^\s\r\n]+)\s*$/im.exec(report)?.[1] || "").toLowerCase();
              refs.push(...messageIds(/^Original-Message-ID:\s*(.+)$/im.exec(report)?.[1]));
              for (const attachment of mail.attachments || []) {
                if (["message/rfc822", "text/rfc822-headers"].includes(attachment.contentType)) {
                  refs.push(...messageIds(/^Message-ID:\s*(.+)$/im.exec(attachment.content.toString("utf8").split(/\r?\n\r?\n/)[0])?.[1]));
                }
              }
            }
            const reference = refs.slice(0, 50);
            const address = bounce ? reportedAddress : from;
            const validAddress = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address);
            let recipient = validAddress && reference.length ? await EmailCampaignRunRecipient.findOne({
              organization, email: address, providerMessageId: { $in: reference }, status: { $in: ["sent", "delivered", "bounced"] },
            }).lean() : null;
            if (!recipient && !bounce && !dsn && validAddress && reference.length) {
              const prior = await EmailConversationMessage.findOne({ organization, mailbox, direction: "outgoing", address, messageId: { $in: reference } }).lean();
              if (prior) recipient = await EmailCampaignRunRecipient.findOne({ organization, _id: prior.recipient, email: address }).lean();
            }
            if (recipient && (bounce || !dsn) && from !== mailbox) {
              // Match current sender mailbox too, preventing unrelated mailbox imports.
              const sender = await (await import("../models/EmailCampaignModels.js")).EmailSender.exists({ organization, _id: recipient.sender, fromEmail: mailbox });
              if (sender) {
                const messageId = messageIds(mail.messageId)[0] || "uid:" + validity + ":" + uid;
                await EmailConversationMessage.updateOne({ organization, mailbox, messageId }, { $setOnInsert: {
                  organization, mailbox, messageId, recipient: recipient._id, direction: bounce ? "bounce" : "incoming",
                  address, subject: String(mail.subject || "").slice(0,250), text: String(mail.text || "").slice(0,20000),
                  receivedAt: new Date(), status: bounce ? "reported" : "received",
                } }, { upsert: true });
                if (!bounce && !mail.headers?.get("auto-submitted")) {
                  // Only the unquoted leading reply is passed to the existing consent service.
                  const reply = String(mail.text || "").split(/\r?\n(?=>|On .+ wrote:|From:|-----Original Message-----)/i)[0].trim();
                  if (reply && reply.length <= 500 && !/^(?:>|On .+ wrote:|From:)/i.test(reply)) {
                    await processCommunicationOptOutReply({ organizationId: String(organization), channel: "email", address, messageId, reply });
                  }
                }
                await EmailCampaignRunRecipient.updateOne({ organization, _id: recipient._id, [bounce ? "bounceReportedAt" : "repliedAt"]: null },
                  { $set: { [bounce ? "bounceReportedAt" : "repliedAt"]: new Date() } });
              }
            }
          }
        }
        cursor = uid;
        await EmailEngagementSettings.updateOne({ _id: config._id, mailboxEnabled: true, mailboxKey: config.mailboxKey }, { $set: { lastUid: cursor } });
      }
    } finally { lock.release(); }
  } finally { try { await client.logout(); } catch { client.close(); } }
}
let busy = false;
export function startEmailMailboxWorker() {
  if (process.env.EMAIL_IMAP_WORKER_ENABLED !== "true") return;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const configs = await EmailEngagementSettings.find({ mailboxEnabled: true }).sort({ lastPollAt: 1 }).limit(10).lean();
      for (const config of configs) {
        const claim = await EmailEngagementSettings.findOneAndUpdate({ _id: config._id, mailboxEnabled: true,
          $or: [{ leaseUntil: { $lt: new Date() } }, { leaseUntil: null }] },
          { $set: { leaseUntil: new Date(Date.now() + 30 * 60000), lastPollAt: new Date() } }, { new: true }).lean();
        if (!claim) continue;
        let pollError = "";
        try { await pollMailbox(claim); } catch { pollError = "Mailbox sync failed. Check IMAP access, mapping and credentials."; }
        await EmailEngagementSettings.updateOne({ _id: claim._id }, { $set: { pollError, leaseUntil: null } });
      }
    } catch { console.error("[email mailbox] Poll failed"); }
    finally { busy = false; }
  };
  setInterval(() => void tick(), 60000).unref();
  void tick();
}
export async function replyToEmail(organization: Types.ObjectId, recipientId: string, body: string, actor: string) {
  const recipient = await EmailCampaignRunRecipient.findOne({ organization, _id: recipientId, status: { $in: ["sent", "delivered"] } }).lean();
  if (!recipient) throw new Error("Recipient unavailable");
  const config = await requireLiveEmailConfiguration(organization, recipient.sender);
  const mailbox = config.sender.fromEmail.toLowerCase();
  const incoming = await EmailConversationMessage.findOne({ organization, recipient: recipient._id, mailbox, direction: "incoming" }).sort({ receivedAt: -1 }).lean();
  if (!incoming) throw new Error("No inbound reply");
  // Retain the same independent email opt-in and suppression checks as campaigns.
  if (await EmailSuppression.exists({ organization, email: recipient.email })) throw new Error("Recipient suppressed");
  const eligible = recipient.contact ? await Contact.exists({ _id: recipient.contact, organization, email: recipient.email, isActive: true, emailOptedIn: true, consentStatus: { $ne: "opted_out" } }) :
    await EmailAudienceContact.exists({ _id: recipient.audienceContact, organization, email: recipient.email, isActive: true, emailOptedIn: true });
  if (!eligible) throw new Error("Recipient not eligible");
  const host = mailboxHost(config.settings.smtpHost);
  if (!host || !await EmailEngagementSettings.exists({ organization, mailboxEnabled: true, mailboxKey: host + ":" + mailbox })) throw new Error("Mailbox disabled");
  // Shared SMTP lease and pacing; count campaign attempts and inbox replies.
  const now = new Date(), day = new Date(now.getTime() - 86400000), hour = new Date(now.getTime() - 3600000);
  const lease = randomUUID();
  const locked = await OrganizationEmailSettings.findOneAndUpdate({ _id: config.settings._id, organization, revision: config.settings.revision, liveSendingEnabled: true, connectionStatus: "verified",
    $and: [{ $or: [{ mailLeaseUntil: null }, { mailLeaseUntil: { $lt: now } }] }, { $or: [{ nextEmailAt: null }, { nextEmailAt: { $lte: now } }] }] },
    { $set: { mailLeaseToken: lease, mailLeaseUntil: new Date(now.getTime() + 120000), nextEmailAt: new Date(now.getTime() + config.settings.sendIntervalSeconds * 1000) } });
  if (!locked) throw new Error("Mailbox busy. Try later.");
  try {
    for (const [since, limit] of [[day, config.settings.dailySendLimit], [hour, config.settings.hourlySendLimit]] as const) {
      const count = await EmailCampaignRunRecipient.countDocuments({ organization, sendAttemptAt: { $gte: since } }) +
        await EmailConversationMessage.countDocuments({ organization, direction: "outgoing", createdAt: { $gte: since } });
      if (count >= limit) throw new Error("Sending limit reached");
    }
    const transport = await createOrganizationSmtpTransport(config.settings, String(organization));
    try {
      if (await EmailSuppression.exists({ organization, email: recipient.email })) throw new Error("Recipient suppressed");
      const messageId = "<" + randomUUID() + "@surelysend.com>";
      const subject = ("Re: " + incoming.subject.replace(/^Re:\s*/i, "")).replace(/[\r\n]/g," ").slice(0,250);
      const row = await EmailConversationMessage.create({ organization, recipient: recipient._id, mailbox, messageId, direction: "outgoing", subject, text: body, address: recipient.email, receivedAt: now, status: "processing", actor });
      try {
        const unsubscribeUrl = createEmailUnsubscribeUrl(String(organization), String(recipient._id));
        const result = await transport.sendMail({ from: { name: config.sender.fromName, address: mailbox }, to: recipient.email, subject, text: body + "\n\nUnsubscribe: " + unsubscribeUrl,
          headers: { "List-Unsubscribe": "<" + unsubscribeUrl + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
          messageId, inReplyTo: messageIds(incoming.messageId)[0], references: messageIds(recipient.providerMessageId),
          disableFileAccess: true, disableUrlAccess: true });
        await EmailConversationMessage.updateOne({ _id: row._id, organization }, { $set: { status: result.accepted.some((a: unknown) => String(a).toLowerCase() === recipient.email) ? "accepted" : "uncertain" } });
      } catch { await EmailConversationMessage.updateOne({ _id: row._id, organization }, { $set: { status: "uncertain" } }); }
    } finally { transport.close(); }
  } finally { await OrganizationEmailSettings.updateOne({ _id: config.settings._id, mailLeaseToken: lease }, { $set: { mailLeaseToken: "", mailLeaseUntil: null } }); }
}
