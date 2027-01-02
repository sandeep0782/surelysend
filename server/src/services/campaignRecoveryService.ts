import CampaignRun from "../models/CampaignRun";
import CampaignRunRecipient from "../models/CampaignRunRecipient";
import WhatsAppMessage from "../models/WhatsAppMessage";

export interface CampaignRecoveryReport {
  runId: string;
  status: string;
  pending: number;
  sending: number;
  sendUnknown: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number;
  requiresReconciliation: boolean;
}

/**
 * Read-only recovery assessment.
 *
 * Does not:
 * - Send WhatsApp messages
 * - Retry recipients
 * - Change database records
 * - Reset sending statuses
 */
export async function inspectCampaignRunRecovery(
  runId: string,
): Promise<CampaignRecoveryReport> {
  const run = await CampaignRun.findById(runId);

  if (!run) {
    throw new Error("Campaign run not found.");
  }

  const results = await CampaignRunRecipient.aggregate<{
    _id: string;
    count: number;
  }>([
    {
      $match: {
        campaignRun: run._id,
        organization: run.organization,
      },
    },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  const counts: Record<string, number> = {};

  for (const result of results) {
    counts[result._id] = result.count;
  }

  return {
    runId: run.id,
    status: run.status,
    pending: counts.pending || 0,
    sending: counts.sending || 0,
    sendUnknown: counts.send_unknown || 0,
    sent: counts.sent || 0,
    delivered: counts.delivered || 0,
    read: counts.read || 0,
    failed: counts.failed || 0,
    skipped: counts.skipped || 0,
    requiresReconciliation:
      (counts.sending || 0) > 0 ||
      (counts.send_unknown || 0) > 0 ||
      run.status === "running",
  };
}

export async function canSafelyResumeCampaignRun(runId: string): Promise<{
  canResume: boolean;
  reason: string;
}> {
  const report = await inspectCampaignRunRecovery(runId);

  if (report.status !== "running") {
    return {
      canResume: false,
      reason: `Campaign run status is ${report.status}.`,
    };
  }

  if (report.sending > 0 || report.sendUnknown > 0) {
    return {
      canResume: false,
      reason: `${report.sending + report.sendUnknown} recipients have uncertain sending outcomes.`,
    };
  }

  const run = await CampaignRun.findById(runId);

  if (!run) {
    throw new Error("Campaign run not found.");
  }

  const existingMessages = await WhatsAppMessage.countDocuments({
    organization: run.organization,
    campaignRun: run._id,
  });

  if (existingMessages > 0) {
    return {
      canResume: false,
      reason: `${existingMessages} WhatsApp message records exist. Manual reconciliation required before resuming.`,
    };
  }
  
  if (report.pending === 0) {
    return {
      canResume: false,
      reason: "No pending recipients remain.",
    };
  }

  return {
    canResume: true,
    reason: "No sending recipients detected; pending recipients exist.",
  };
}

export async function findRecipientsWithoutMessages(
  runId: string,
): Promise<string[]> {
  const run = await CampaignRun.findById(runId);

  if (!run) {
    throw new Error("Campaign run not found.");
  }

  const sendingRecipients = await CampaignRunRecipient.find({
    campaignRun: run._id,
    organization: run.organization,
    status: "sending",
  }).select("_id");

  const missingMessageIds: string[] = [];

  for (const recipient of sendingRecipients) {
    const message = await WhatsAppMessage.exists({
      organization: run.organization,
      campaignRun: run._id,
      campaignRunRecipient: recipient._id,
    });

    if (!message) {
      missingMessageIds.push(recipient._id.toString());
    }
  }

  return missingMessageIds;
}
