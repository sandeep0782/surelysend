import { createHash } from "node:crypto";

import VoiceCall from "../../models/VoiceCall.js";
import VoiceCampaign from "../../models/VoiceCampaign.js";
import VoiceCampaignRun from "../../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../../models/VoiceCampaignRunRecipient.js";
import VoiceConversation from "../../models/VoiceConversation.js";

import { Organization } from "../../models/Organization.js";
import { VoiceAgent } from "../../models/VoiceAgent.js";

import {
  withVoiceRunTransaction,
} from "../voiceCampaignTransactionService.js";

import {
  VOICE_WORKER_ID,
  VoiceLeaseLostError,
} from "../voiceCampaignLeaseService.js";

import {
  getISTDayBounds,
  evaluateCampaignLimits,
  CampaignDispatchDeferredError,
} from "../voiceCampaignLimitsService.js";

import {
  authorizePlivoCampaignContact,
} from "./plivoCampaignAuthorization.js";

import {
  submitReservedPlivoCall,
  type PlivoDispatchFilter,
} from "./plivoCallDispatchService.js";

import {
  plivoStreamingEnabled,
} from "./plivoGeminiBridge.js";

interface CampaignCallInput {
  organizationId: string;
  runId: string;
  runRecipientId: string;
  executionToken: string;
}

export async function dispatchPlivoCampaignCall(
  input: CampaignCallInput
) {
  const {
    organizationId,
    runId,
    runRecipientId,
    executionToken,
  } = input;

  if (
    process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED !== "true" ||
    !plivoStreamingEnabled()
  ) {
    throw new Error("Live voice campaigns are disabled.");
  }

  const caller = process.env.PLIVO_FROM_NUMBER?.trim() || "";

  if (!/^\+91[0-9]{10}$/.test(caller)) {
    throw new Error("Invalid Plivo caller number.");
  }

  const reservation = await withVoiceRunTransaction(
    runId,
    organizationId,
    executionToken,

    async session => {
      const run = await VoiceCampaignRun.findOne({
        _id: runId,
        organization: organizationId,
        mode: "telephone_live",
        status: "running",
        workerId: VOICE_WORKER_ID,
        executionToken,
      }).session(session);

      if (!run) throw new VoiceLeaseLostError();

      if (run.controlRequest) {
        throw new Error("Live campaign control requested.");
      }

      const campaign = await VoiceCampaign.findOne({
        _id: run.campaign,
        organization: organizationId,
        executionMode: "telephone_live",
        status: "running",
      }).session(session);

      if (!campaign) throw new VoiceLeaseLostError();

      if (
        run.totalRecipients < 1 ||
        run.totalRecipients > 10000 ||
        campaign.maxAttempts !== 1 ||
        !Number.isInteger(campaign.dailyCallLimit) ||
        campaign.dailyCallLimit < 1 ||
        campaign.dailyCallLimit > 1000 ||
        !Number.isInteger(campaign.maxCallDurationSeconds) ||
        campaign.maxCallDurationSeconds < 30 ||
        campaign.maxCallDurationSeconds > 60
      ) {
        throw new Error("Live campaign pilot limits exceeded.");
      }

      const recipient = await VoiceCampaignRunRecipient.findOne({
        _id: runRecipientId,
        organization: organizationId,
        campaign: campaign._id,
        run: runId,
        mode: "telephone_live",
        status: "processing",
        workerId: VOICE_WORKER_ID,
        executionToken,
      }).session(session);

      if (!recipient) throw new VoiceLeaseLostError();

      const snapshotCount =
        await VoiceCampaignRunRecipient.countDocuments({
          organization: organizationId,
          run: runId,
        }).session(session);

      if (snapshotCount !== run.totalRecipients) {
        throw new Error("Campaign recipient snapshot is incomplete.");
      }

      const activeOrganization = await Organization.exists({
        _id: organizationId,
        status: "active",
      }).session(session);

      const agent = await VoiceAgent.findOne({
        _id: campaign.voiceAgent,
        organization: organizationId,
        isActive: true,
      }).session(session);

      if (!activeOrganization || !agent) {
        throw new Error("Organization or voice agent is inactive.");
      }

      const authorization = await authorizePlivoCampaignContact({
        organizationId,
        contactId: String(recipient.contact),
        snapshotPhoneNumber: recipient.phoneNumber,
        session,
      });

      const idempotencyKey =
        "campaign-live:" + runRecipientId + ":1";

      let call = await VoiceCall.findOne({
        organization: organizationId,
        run: runId,
        runRecipient: runRecipientId,
        attemptNumber: 1,
      }).session(session);

      if (call) {
        if (
          call.telephonyProvider !== "plivo" ||
          call.simulated ||
          call.idempotencyKey !== idempotencyKey ||
          String(call.campaign) !== String(campaign._id) ||
          String(call.voiceAgent) !== String(agent._id) ||
          String(call.contact) !== String(recipient.contact) ||
          call.toNumber !== authorization.toNumber ||
          call.fromNumber !== caller ||
          call.maxDurationSeconds !== campaign.maxCallDurationSeconds ||
          call.direction !== "outbound" ||
          !call.conversation
        ) {
          throw new Error("Existing campaign call reference conflict.");
        }

        // Never redial an accepted or uncertain submission.
        if (
          call.dispatchStatus !== "pending" ||
          call.status !== "queued"
        ) {
          return { call, filter: null };
        }
      }

      const now = new Date();
      const day = getISTDayBounds(now);

      const callsToday = await VoiceCall.countDocuments({
        organization: organizationId,
        campaign: campaign._id,
        telephonyProvider: "plivo",
        simulated: false,
        dispatchStartedAt: {
          $gte: day.start,
          $lt: day.end,
        },
      }).session(session);

      const decision = evaluateCampaignLimits({
        callingWindowStart: campaign.callingWindowStart,
        callingWindowEnd: campaign.callingWindowEnd,
        dailyCallLimit: campaign.dailyCallLimit,
        callsToday,
        now,
      });

      if (!decision.allowed) {
        throw new CampaignDispatchDeferredError(decision);
      }

      if (!call) {
        const conversationId = createHash("sha256")
          .update(JSON.stringify([
            organizationId,
            idempotencyKey,
          ]))
          .digest("hex")
          .slice(0, 24);

        await VoiceConversation.create([{
          _id: conversationId,
          organization: organizationId,
          voiceAgent: agent._id,
          provider: "gemini",
          channel: "phone",
          direction: "outbound",
          phoneNumber: authorization.toNumber,
          language: agent.language,
          status: "initiated",
          analysisStatus: "skipped",
          createdBy: run.triggeredBy,
        }], { session });

        [call] = await VoiceCall.create([{
          organization: organizationId,
          campaign: campaign._id,
          run: runId,
          runRecipient: runRecipientId,
          contact: recipient.contact,
          voiceAgent: agent._id,
          conversation: conversationId,
          telephonyProvider: "plivo",
          aiProvider: "gemini",
          idempotencyKey,
          attemptNumber: 1,
          direction: "outbound",
          fromNumber: caller,
          toNumber: authorization.toNumber,
          simulated: false,
          status: "queued",
          maxDurationSeconds: campaign.maxCallDurationSeconds,
          createdBy: run.triggeredBy,
        }], { session });
      }

      const filter: PlivoDispatchFilter = {
        _id: String(call._id),
        organization: organizationId,
        campaign: String(campaign._id),
        run: runId,
        runRecipient: runRecipientId,
        telephonyProvider: "plivo",
        simulated: false,
        direction: "outbound",
        fromNumber: caller,
        toNumber: authorization.toNumber,
      };

      const reserved = await VoiceCall.findOneAndUpdate(
        {
          ...filter,
          status: "queued",
          dispatchStatus: "pending",
          providerRequestId: "",
          providerCallId: "",
          liveTestLock: "",
        },
        {
          $set: {
            dispatchStatus: "dispatching",
            dispatchStartedAt: now,
            liveTestLock: "plivo-live-test",
          },
        },
        {
          session,
          returnDocument: "after",
          runValidators: true,
        }
      );

      if (!reserved) {
        throw new Error("Campaign call reservation failed.");
      }

      return { call: reserved, filter };
    },

    "telephone_live"
  );

  if (!reservation.filter) {
    return reservation.call;
  }

  // Submit to Plivo only after the MongoDB transaction commits.
  return submitReservedPlivoCall(
    reservation.filter,
    reservation.call
  );
}
