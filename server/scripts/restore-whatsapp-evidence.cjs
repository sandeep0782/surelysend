"use strict";

// Administrative repair for existing legacy approval records only.
// Supply ORIGINAL permission evidence exported from an authorized system.
// A contact list or administrative approval timestamp is not evidence.
// This command never starts or retries a campaign.
const fs = require("node:fs");
const path = require("node:path");

const HEADER = [
  "phoneNumber", "permissionGrantedAt", "source",
  "evidenceReference", "permissionScope",
];
const LEGACY = "admin_verified_existing_consent";
const APPROVAL_SCOPE = "whatsapp_marketing";

function isPastDate(value, now = new Date()) {
  return value instanceof Date &&
    Number.isFinite(value.getTime()) && value <= now;
}

function parseEvidence(rows, now = new Date()) {
  const seen = new Set();
  if (!rows.length) throw new Error("The evidence CSV is empty.");
  return rows.map((row, index) => {
    const line = index + 2;
    const phoneNumber = String(row.phoneNumber || "").trim().replace(/^\+/, "");
    const originalDate = String(row.permissionGrantedAt || "").trim();
    const source = String(row.source || "").trim();
    const reference = String(row.evidenceReference || "").trim();
    const scope = String(row.permissionScope || "").trim();
    // Require an explicit timezone: do not guess date or timezone.
    const zonedTimestamp =
      /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
    const date = new Date(originalDate);
    const combined = source + " | evidence:" + reference;
    if (!/^[1-9]\d{7,14}$/.test(phoneNumber) ||
        scope !== APPROVAL_SCOPE ||
        !zonedTimestamp.test(originalDate) || !isPastDate(date, now) ||
        !source || !reference ||
        source.toLowerCase().includes(LEGACY) ||
        /[\r\n]/.test(combined) || combined.length > 250) {
      throw new Error("Invalid or incomplete permission evidence at CSV row " + line);
    }
    // Date.parse normalizes some impossible dates; check the calendar.
    const day = originalDate.slice(0, 10);
    const calendar = new Date(day + "T00:00:00Z");
    if (!Number.isFinite(calendar.getTime()) ||
        calendar.toISOString().slice(0, 10) !== day) {
      throw new Error("Invalid calendar date at CSV row " + line);
    }
    if (seen.has(phoneNumber)) {
      throw new Error("Duplicate phone record at CSV row " + line);
    }
    seen.add(phoneNumber);
    return { phoneNumber, date, source: combined };
  });
}

function blocked(contact, suppression) {
  return !contact || Boolean(suppression) || contact.isActive !== true ||
    contact.subscriptionEnabled === false ||
    contact.consentStatus === "opted_out" || Boolean(contact.optedOutAt) ||
    contact.optedIn !== true;
}

function sameEvidence(record, evidence) {
  return Boolean(record && record.optedIn === true &&
    record.optInSource === evidence.source &&
    record.optedInAt instanceof Date &&
    record.optedInAt.getTime() === evidence.date.getTime());
}

function legacy(record, now) {
  return Boolean(record && record.optedIn === true &&
    record.optInSource === LEGACY &&
    record.optedInAt == null &&
    isPastDate(record.consentApprovedAt, now));
}

function conditions(recordId, identity, now, master) {
  const query = {
    _id: recordId, ...identity, optedIn: true,
    optInSource: LEGACY, optedInAt: null,
    consentApprovedAt: { $type: "date", $lte: now },
  };
  if (master) Object.assign(query, {
    isActive: true,
    subscriptionEnabled: { $ne: false },
    consentStatus: "opted_in",
    optedOutAt: null,
  });
  return query;
}

async function processRow(db, row, evidence, run, session, apply) {
  const opts = session ? { session } : {};
  const identity = { organization: run.organization, phoneNumber: row.phoneNumber };
  const parentIdentity = { ...identity, campaign: run.campaign };
  const contacts = db.collection("contacts");
  const recipients = db.collection("campaignrecipients");
  const contact = await contacts.findOne(identity, opts);
  const recipient = await recipients.findOne({ _id: row.recipient, ...parentIdentity }, opts);
  const suppression = await db.collection("whatsappsuppressions").findOne(identity, opts);
  if (blocked(contact, suppression)) return "blockedOrMissingContact";
  if (!recipient) return "missingOrMismatchedRecipient";
  const now = new Date();
  if (evidence.date > now) return "evidenceConflict";
  // The supplied evidence must predate the legacy approval it substantiates.
  const masterLegacy = legacy(contact, now) && contact.consentStatus === "opted_in";
  const recipientLegacy = legacy(recipient, now);
  const masterSame = sameEvidence(contact, evidence);
  const recipientSame = sameEvidence(recipient, evidence);
  if ((!masterLegacy && !masterSame) || (!recipientLegacy && !recipientSame)) {
    return "existingEvidenceConflict";
  }
  if ((masterLegacy && evidence.date > contact.consentApprovedAt) ||
      (recipientLegacy && evidence.date > recipient.consentApprovedAt)) {
    return "evidenceConflict";
  }
  if (masterSame && recipientSame) return "alreadyRestored";
  if (!apply) return "ready";
  const update = { $set: {
    optedInAt: evidence.date,
    optInSource: evidence.source,
    updatedAt: now,
  }};
  if (masterLegacy) {
    const result = await contacts.updateOne(
      conditions(contact._id, identity, now, true), update, opts);
    if (result.matchedCount !== 1) throw new Error("Master record changed; transaction aborted.");
  }
  if (recipientLegacy) {
    const result = await recipients.updateOne(
      conditions(recipient._id, parentIdentity, now, false), update, opts);
    if (result.matchedCount !== 1) throw new Error("Recipient record changed; transaction aborted.");
  }
  // No updates to campaignrunrecipients, suppression, or opt-in flags.
  return "restored";
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const runIndex = args.indexOf("--run");
  const fileIndex = args.indexOf("--evidence");
  const runId = args[runIndex + 1];
  const file = args[fileIndex + 1];
  if (args.includes("--help")) {
    console.log("node scripts/restore-whatsapp-evidence.cjs --run RUN_ID --evidence /path/to/original-permissions.csv [--apply --confirm-original-evidence]");
    console.log("CSV columns: " + HEADER.join(","));
    console.log("Default: read-only preview. Requires original permission evidence, not a contact list.");
    return;
  }
  if (runIndex < 0 || fileIndex < 0 || !/^[a-fA-F0-9]{24}$/.test(runId || "") ||
      !file || !file.toLowerCase().endsWith(".csv") ||
      (apply && !args.includes("--confirm-original-evidence"))) {
    throw new Error("Use --run RUN_ID --evidence CSV. To apply add --apply --confirm-original-evidence.");
  }
  const mongoose = require("mongoose");
  const { parse } = require("csv-parse/sync");
  const rows = parse(fs.readFileSync(path.resolve(file)), {
    bom: true, trim: true, skip_empty_lines: true,
    columns: header => {
      if (header.length !== HEADER.length || !HEADER.every((v, i) => header[i] === v)) {
        throw new Error("CSV header must be: " + HEADER.join(","));
      }
      return header;
    },
  });
  const evidenceRows = parseEvidence(rows);
  require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI missing.");
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    const db = mongoose.connection.db;
    const run = await db.collection("campaignruns").findOne({
      _id: new mongoose.Types.ObjectId(runId),
    });
    if (!run?.organization || !run?.campaign) throw new Error("Campaign run not found.");
    if (!["completed", "failed", "cancelled", "canceled"].includes(run.status)) {
      throw new Error("Only terminal campaign runs may be repaired. Pause active campaigns first.");
    }
    const skipped = await db.collection("campaignrunrecipients").find({
      campaignRun: run._id, campaign: run.campaign, organization: run.organization,
      status: "skipped", failureReason: "CAMPAIGN_CONSENT_NOT_VALID",
    }).toArray();
    const byPhone = new Map();
    for (const row of skipped) {
      if (byPhone.has(row.phoneNumber)) throw new Error("Duplicate run recipients; review required.");
      byPhone.set(row.phoneNumber, row);
    }
    const evidencePhones = new Set(evidenceRows.map(row => row.phoneNumber));
    const counts = {
      skippedInRun: skipped.length,
      noSuppliedEvidence: skipped.filter(row => !evidencePhones.has(row.phoneNumber)).length,
      evidenceOutsideRun: 0,
      ready: 0, restored: 0, alreadyRestored: 0,
      blockedOrMissingContact: 0, missingOrMismatchedRecipient: 0,
      existingEvidenceConflict: 0, evidenceConflict: 0,
    };
    // Verify scope + validation in preview before any writes.
    for (const evidence of evidenceRows) {
      const row = byPhone.get(evidence.phoneNumber);
      if (!row) { counts.evidenceOutsideRun++; continue; }
      const outcome = await processRow(db, row, evidence, run, null, false);
      counts[outcome]++;
    }
    console.log("Campaign run:", runId);
    console.log("Preview (no changes):");
    console.table(counts);
    if (!apply) return;
    // Do not apply a mixed or conflicting evidence file automatically.
    if (counts.evidenceOutsideRun || counts.blockedOrMissingContact ||
        counts.missingOrMismatchedRecipient || counts.existingEvidenceConflict ||
        counts.evidenceConflict) {
      throw new Error("Review conflicting or blocked records before applying. Nothing changed.");
    }
    // One transaction: if any update fails, roll back all updates.
    const session = await mongoose.startSession();
    try {
      let restored = 0;
      await session.withTransaction(async () => {
        restored = 0;
        const currentRun = await db.collection("campaignruns").findOne({
          _id: run._id, organization: run.organization, campaign: run.campaign, status: run.status,
        }, {session});
        if (!currentRun) throw new Error("Run changed; transaction aborted.");
        for (const evidence of evidenceRows) {
          const outcome = await processRow(db, byPhone.get(evidence.phoneNumber), evidence, run, session, true);
          if (outcome === "restored") restored++;
          else if (outcome !== "alreadyRestored") throw new Error("Eligibility changed; transaction aborted.");
        }
      });
      console.log("Restored permission records for:", restored);
      console.log("Historical run recipients changed: 0");
      console.log("Messages sent: 0");
    } finally { await session.endSession(); }
  } finally { await mongoose.disconnect(); }
}

module.exports = {parseEvidence, blocked, sameEvidence, legacy, conditions, processRow};
if (require.main === module) {
  main().catch(error => {
    // Never print raw database exceptions which could include PII or credentials.
    if (error.constructor === Error) console.error(error.message);
    else console.error("Repair stopped:", error.name);
    process.exitCode = 1;
  });
}
