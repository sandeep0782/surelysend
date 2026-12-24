import VoiceCall from "../models/VoiceCall.js";

import {
  getISTDayBounds,
  evaluateCampaignLimits,
  CampaignDispatchDeferredError,
} from "./voiceCampaignLimitsService.js";

import {
  deferVoiceCampaign,
} from "./voiceCampaignDeferralService.js";

import {
  processTelephoneRecipient,
} from "./voiceTelephoneRecipientService.js";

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
import VoiceCampaign from "../models/VoiceCampaign.js";
import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";

export async function processVoiceCampaignTelephone(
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

  const run = await claimVoiceRun(runId, organizationId, "telephone_simulation");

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
      "telephone_simulation",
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
      "telephone_simulation",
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
        "telephone_simulation",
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
    executionMode: "telephone_simulation",
    status: "running",
  };

  const recipientFilter = {
    organization,
    campaign: run.campaign,
    run: run._id,
    mode: "telephone_simulation",
  };

  const runFilter = {
    _id: run._id,
    organization,
    campaign: run.campaign,
    mode: "telephone_simulation",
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

    const cancelledCount =
      await VoiceCampaignRunRecipient.countDocuments({
        ...recipientFilter,
        status: "cancelled",
      }).session(session);

    return {
      cancelledCount,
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
            $or: [
              { nextAttemptAt: null },
              { nextAttemptAt: { $lte: new Date() } },
            ],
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

      if (!recipient) {
        const nextRecipient =
          await VoiceCampaignRunRecipient.findOne({
            ...recipientFilter,
            status: "pending",
            nextAttemptAt: { $ne: null },
          })
            .sort({ nextAttemptAt: 1, _id: 1 })
            .select("nextAttemptAt")
            .lean();

        if (nextRecipient?.nextAttemptAt) {
          const nextExecutionAt = new Date(
            nextRecipient.nextAttemptAt
          );

          if (nextExecutionAt.getTime() <= Date.now()) {
            continue;
          }

          await deferVoiceCampaign({
            organizationId,
            runId,
            executionToken,
            nextExecutionAt,
            reason: "retry-wait",
          });

          return;
        }

        break;
      }

      const existingCall = await VoiceCall.exists({
        organization,
        campaign: campaign._id,
        run: run._id,
        runRecipient: recipient._id,
        attemptNumber: recipient.attempts + 1,
        telephonyProvider: "mock",
        simulated: true,
        providerCallId: { $type: "string", $gt: "" },
      });

      if (!existingCall) {
        const now = new Date();
        const day = getISTDayBounds(now);

        const callsToday = await VoiceCall.countDocuments({
          organization,
          campaign: campaign._id,
          telephonyProvider: "mock",
          simulated: true,
          initiatedAt: {
            $gte: day.start,
            $lt: day.end,
          },
        });

        const decision = evaluateCampaignLimits({
          callingWindowStart: campaign.callingWindowStart,
          callingWindowEnd: campaign.callingWindowEnd,
          dailyCallLimit: campaign.dailyCallLimit,
          callsToday,
          now,
        });

        if (!decision.allowed) {
          await deferVoiceCampaign({
            organizationId,
            runId,
            executionToken,
            nextExecutionAt: decision.nextExecutionAt,
            reason: decision.reason,
          });

          return;
        }
      }

      try {
        await processTelephoneRecipient({
          organizationId,
          runId,
          runRecipientId: recipient._id.toString(),
          executionToken,
        });
      } catch (error) {
        if (error instanceof CampaignDispatchDeferredError) {
          await deferVoiceCampaign({
            organizationId,
            runId,
            executionToken,
            nextExecutionAt: error.decision.nextExecutionAt,
            reason: error.decision.reason,
          });

          return;
        }

        throw error;
      }

    }

    await ensureOwnership();

    const result = await ownedTransaction(async session => {
      const statistics = await getStatistics(session);

      const processed =
        statistics.simulatedCount +
        statistics.skippedCount +
        statistics.failedCount + statistics.cancelledCount;

      if (
        processed !== statistics.totalRecipients ||
        statistics.totalRecipients !== run.totalRecipients
      ) {
        throw new Error("Campaign recipient totals do not match.");
      }

      const finalStatus =
        (statistics.failedCount + statistics.cancelledCount) > 0 ? "failed" : "completed";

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

    console.log("[VOICE CAMPAIGN TELEPHONE] Finished", {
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
      await VoiceCampaignRun.updateOne(
        runFilter,
        {
          $set: {
            leaseExpiresAt: new Date(),
            lastError:
              "Telephone execution interrupted; recovery required.",
          },
        },
        { session },
      );
    });

    console.error("[VOICE CAMPAIGN TELEPHONE] Failed", {
      runId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  } finally {
    clearInterval(heartbeat);
  }
}
