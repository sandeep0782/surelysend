import { Types, type ClientSession } from "mongoose";

import {
  withVoiceRunTransaction,
} from "./voiceCampaignTransactionService.js";

import {
  claimVoiceRun,
  renewVoiceRunLease,
  assertVoiceRunOwnership,
  VoiceLeaseLostError,
  VOICE_WORKER_ID,
  VOICE_HEARTBEAT_MS,
  VOICE_LEASE_MS,
} from "./voiceCampaignLeaseService.js";

import { Organization } from "../models/Organization.js";
import { VoiceAgent } from "../models/VoiceAgent.js";
import Contact from "../models/Contact.js";
import VoiceCampaign from "../models/VoiceCampaign.js";
import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";

export async function processVoiceCampaignDryRun(
  runId: string,
  organizationId: string,
): Promise<void> {
  if (
    !Types.ObjectId.isValid(runId) ||
    !Types.ObjectId.isValid(organizationId)
  ) {
    throw new Error("Invalid voice campaign run or organization ID.");
  }

  const organization = new Types.ObjectId(organizationId);

  const run = await claimVoiceRun(runId, organizationId);

  if (!run) return;

  const executionToken = run.executionToken;

  function ownedTransaction<T>(
    operation: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    return withVoiceRunTransaction(
      runId,
      organizationId,
      executionToken,
      operation,
    );
  }

  let leaseLost = false;
  let heartbeatBusy = false;

  async function ensureOwnership() {
    if (leaseLost) {
      throw new VoiceLeaseLostError();
    }

    await assertVoiceRunOwnership(
      runId,
      organizationId,
      executionToken,
    );
  }

  const heartbeat = setInterval(async () => {
    if (heartbeatBusy || leaseLost) return;

    heartbeatBusy = true;

    try {
      const renewed = await renewVoiceRunLease(
        runId,
        organizationId,
        executionToken,
      );

      if (!renewed) leaseLost = true;
    } catch {
      leaseLost = true;
    } finally {
      heartbeatBusy = false;
    }
  }, VOICE_HEARTBEAT_MS);

  const campaignFilter = {
    _id: run.campaign,
    organization,
    executionMode: "dry_run",
    status: "running",
  };

  const recipientFilter = {
    organization,
    campaign: run.campaign,
    run: run._id,
    mode: "dry_run",
  };

  const runFilter = {
    _id: run._id,
    organization,
    campaign: run.campaign,
    mode: "dry_run",
    status: "running",
    workerId: VOICE_WORKER_ID,
    executionToken,
  };

  async function getStatistics(session: ClientSession) {
    const totalRecipients =
      await VoiceCampaignRunRecipient.countDocuments(
        recipientFilter
      ).session(session);

    const simulatedCount =
      await VoiceCampaignRunRecipient.countDocuments({
        ...recipientFilter,
        status: "simulated",
      }).session(session);

    const skippedCount =
      await VoiceCampaignRunRecipient.countDocuments({
        ...recipientFilter,
        status: "skipped",
      }).session(session);

    const failedCount =
      await VoiceCampaignRunRecipient.countDocuments({
        ...recipientFilter,
        status: "failed",
      }).session(session);

    return {
      totalRecipients,
      eligibleCount: simulatedCount,
      simulatedCount,
      skippedCount,
      failedCount,
    };
  }

  try {
    await ensureOwnership();

    await VoiceCampaignRun.updateOne(
      {
        ...runFilter,
        startedAt: null,
        leaseExpiresAt: { $gt: new Date() },
      },
      {
        $set: { startedAt: new Date() },
      },
    );

    const activeOrganization = await Organization.exists({
      _id: organization,
      status: "active",
    });

    if (!activeOrganization) {
      throw new Error("Organization is inactive.");
    }

    const campaign = await VoiceCampaign.findOne(
      campaignFilter
    ).lean();

    if (!campaign) {
      throw new Error("Running voice campaign not found.");
    }

    const agent = await VoiceAgent.exists({
      _id: campaign.voiceAgent,
      organization,
      isActive: true,
    });

    if (!agent) {
      throw new Error("Active voice agent not found.");
    }

    const snapshotCount =
      await VoiceCampaignRunRecipient.countDocuments(
        recipientFilter
      );

    if (
      snapshotCount === 0 ||
      snapshotCount !== run.totalRecipients
    ) {
      throw new Error("Campaign recipient snapshot is incomplete.");
    }

    while (true) {
      await ensureOwnership();

      const recipient = await ownedTransaction(
        async session =>
          VoiceCampaignRunRecipient.findOneAndUpdate(
          {
            ...recipientFilter,
            status: "pending",
          },
          {
            $set: {
              status: "processing",
              workerId: VOICE_WORKER_ID,
              executionToken,
              processingLeaseExpiresAt: new Date(
                Date.now() + VOICE_LEASE_MS
              ),
              startedAt: new Date(),
            },
          },
          {
            sort: { createdAt: 1, _id: 1 },
            returnDocument: "after",
            session,
          },
        ),
      );

      if (!recipient) break;

      const currentRecipientFilter = {
        ...recipientFilter,
        _id: recipient._id,
        status: "processing",
        workerId: VOICE_WORKER_ID,
        executionToken,
      };

      async function finalizeRecipient(
        values: Record<string, unknown>,
      ) {
        await ownedTransaction(async session => {
          const result =
            await VoiceCampaignRunRecipient.updateOne(
              currentRecipientFilter,
              {
                $set: {
                  ...values,
                  workerId: "",
                  executionToken: "",
                  processingLeaseExpiresAt: null,
                },
              },
              { session },
            );

          if (result.matchedCount !== 1) {
            throw new VoiceLeaseLostError();
          }
        });
      }

      try {
        const contact = await Contact.exists({
          _id: recipient.contact,
          organization,
          isActive: true,
          phoneNumber: recipient.phoneNumber,
        });

        await ensureOwnership();

        if (!contact) {
          await finalizeRecipient({
            status: "skipped",
            outcome: "not-tested",
            skipReason:
              "Contact inactive, unavailable or phone changed.",
            completedAt: new Date(),
          });

          continue;
        }

        // Dry-run simulation only.
        // No telephone calls or AI API requests.

        await finalizeRecipient({
          status: "simulated",
          outcome: "not-tested",
          durationSeconds: 0,
          attempts: 0,
          completedAt: new Date(),
          skipReason: "",
          errorMessage: "",
        });

      } catch (error) {
        if (error instanceof VoiceLeaseLostError) {
          throw error;
        }

        await ensureOwnership();

        await finalizeRecipient({
          status: "failed",
          outcome: "not-tested",
          errorMessage: "Recipient simulation failed.",
          completedAt: new Date(),
        });
      }
    }

    await ensureOwnership();

    const result = await ownedTransaction(async session => {
      const statistics = await getStatistics(session);

      const processed =
        statistics.simulatedCount +
        statistics.skippedCount +
        statistics.failedCount;

      if (
        processed !== statistics.totalRecipients ||
        statistics.totalRecipients !== run.totalRecipients
      ) {
        throw new Error("Campaign recipient totals do not match.");
      }

      const finalStatus =
        statistics.failedCount > 0 ? "failed" : "completed";

      const completedAt = new Date();

      const finalized = await VoiceCampaignRun.updateOne(
        runFilter,
        {
          $set: {
            ...statistics,
            status: finalStatus,
            completedAt,
            workerId: "",
            executionToken: "",
            leaseExpiresAt: null,
            lastError:
              finalStatus === "failed"
                ? "One or more recipient simulations failed."
                : "",
          },
        },
        { session },
      );

      if (finalized.matchedCount !== 1) {
        throw new VoiceLeaseLostError();
      }

      const updatedCampaign = await VoiceCampaign.updateOne(
        campaignFilter,
        {
          $set: {
            status: finalStatus,
            completedAt,
          },
        },
        { session },
      );

      if (updatedCampaign.matchedCount !== 1) {
        throw new Error("Campaign finalization conflict.");
      }

      return { statistics, finalStatus };
    });

    const { statistics, finalStatus } = result;

    console.log("[VOICE CAMPAIGN DRY RUN] Finished", {
      runId,
      status: finalStatus,
      ...statistics,
    });

  } catch (error) {
    if (leaseLost || error instanceof VoiceLeaseLostError) {
      console.warn("[VOICE CAMPAIGN] Execution lease lost", {
        runId,
      });
      return;
    }

    try {
      await ensureOwnership();
    } catch {
      return;
    }

    await ownedTransaction(async session => {
      const completedAt = new Date();

      await VoiceCampaignRunRecipient.updateMany(
        {
          ...recipientFilter,
          status: { $in: ["pending", "processing"] },
        },
        {
          $set: {
            status: "failed",
            outcome: "not-tested",
            errorMessage: "Campaign execution interrupted.",
            completedAt,
            workerId: "",
            executionToken: "",
            processingLeaseExpiresAt: null,
          },
        },
        { session },
      );

      const statistics = await getStatistics(session);

      const failed = await VoiceCampaignRun.updateOne(
        runFilter,
        {
          $set: {
            ...statistics,
            status: "failed",
            completedAt,
            workerId: "",
            executionToken: "",
            leaseExpiresAt: null,
            lastError: "Voice campaign simulation failed.",
          },
        },
        { session },
      );

      if (failed.matchedCount !== 1) {
        throw new VoiceLeaseLostError();
      }

      const updatedCampaign = await VoiceCampaign.updateOne(
        campaignFilter,
        {
          $set: {
            status: "failed",
            completedAt,
          },
        },
        { session },
      );

      if (updatedCampaign.matchedCount !== 1) {
        throw new Error("Campaign failure finalization conflict.");
      }
    });

    console.error("[VOICE CAMPAIGN DRY RUN] Failed", {
      runId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  } finally {
    clearInterval(heartbeat);
  }
}
