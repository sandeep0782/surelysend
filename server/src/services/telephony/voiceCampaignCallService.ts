import {
  getISTDayBounds,
  evaluateCampaignLimits,
  CampaignDispatchDeferredError,
} from "../voiceCampaignLimitsService.js";

import { createHash } from "node:crypto";
import { Types } from "mongoose";

import VoiceCall from "../../models/VoiceCall.js";
import VoiceConversation from "../../models/VoiceConversation.js";
import VoiceCampaign from "../../models/VoiceCampaign.js";
import VoiceCampaignRun from "../../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../../models/VoiceCampaignRunRecipient.js";
import Contact from "../../models/Contact.js";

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
  getTelephonyProvider,
} from "./telephonyRegistry.js";

interface PrepareCampaignCallInput {
  organizationId: string;
  runId: string;
  runRecipientId: string;
  executionToken: string;
  attemptNumber?: number;
}

export async function prepareCampaignMockCall(
  input: PrepareCampaignCallInput
) {
  for (const id of [
    input.organizationId,
    input.runId,
    input.runRecipientId,
  ]) {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw new Error("Invalid campaign call reference.");
    }
  }

  const attemptNumber = input.attemptNumber ?? 1;

  if (
    !Number.isInteger(attemptNumber) ||
    attemptNumber < 1 ||
    attemptNumber > 3
  ) {
    throw new Error("Invalid attempt number.");
  }

  if (
    process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED !== "true"
  ) {
    throw new Error("Telephone campaign simulation is disabled.");
  }

  const provider = getTelephonyProvider("mock");

  if (!provider.capabilities.simulated) {
    throw new Error("Only mock telephone calls are permitted.");
  }

  const organization = new Types.ObjectId(
    input.organizationId
  );

  return withVoiceRunTransaction(
    input.runId,
    input.organizationId,
    input.executionToken,

    async session => {
      const run = await VoiceCampaignRun.findOne({
        _id: input.runId,
        organization,
        mode: "telephone_simulation",
        status: "running",
        workerId: VOICE_WORKER_ID,
        executionToken: input.executionToken,
      }).session(session);

      if (!run) {
        throw new VoiceLeaseLostError();
      }

      const campaign = await VoiceCampaign.findOne({
        _id: run.campaign,
        organization,
        executionMode: "telephone_simulation",
        status: "running",
      }).session(session);

      if (
        !campaign ||
        attemptNumber > campaign.maxAttempts
      ) {
        throw new Error("Invalid telephone campaign.");
      }

      const recipient =
        await VoiceCampaignRunRecipient.findOne({
          _id: input.runRecipientId,
          organization,
          campaign: campaign._id,
          run: run._id,
          mode: "telephone_simulation",
          status: "processing",
          workerId: VOICE_WORKER_ID,
          executionToken: input.executionToken,
        }).session(session);

      if (!recipient) {
        throw new VoiceLeaseLostError();
      }

      const idempotencyKey =
        "campaign-call:" +
        recipient._id.toString() +
        ":" +
        attemptNumber;

      const existing = await VoiceCall.findOne({
        organization,
        campaign: campaign._id,
        run: run._id,
        runRecipient: recipient._id,
        attemptNumber,
      }).session(session);

      if (existing) {
        if (
          existing.telephonyProvider !== "mock" ||
          !existing.simulated ||
          existing.idempotencyKey !== idempotencyKey ||
          existing.contact?.toString() !==
            recipient.contact.toString() ||
          existing.voiceAgent.toString() !==
            campaign.voiceAgent.toString() ||
          existing.toNumber !== recipient.phoneNumber ||
          !existing.conversation ||
          existing.maxDurationSeconds !==
            campaign.maxCallDurationSeconds
        ) {
          throw new Error("Existing call reference conflict.");
        }

        return existing;
      }

      const activeOrganization =
        await Organization.exists({
          _id: organization,
          status: "active",
        }).session(session);

      const agent = await VoiceAgent.findOne({
        _id: campaign.voiceAgent,
        organization,
        isActive: true,
      }).session(session);

      if (!activeOrganization || !agent) {
        throw new Error("Organization or agent is inactive.");
      }

      const contact = await Contact.exists({
        _id: recipient.contact,
        organization,
        isActive: true,
        phoneNumber: recipient.phoneNumber,
      }).session(session);

      if (!contact) {
        throw new Error("Campaign contact is unavailable.");
      }

      const conversationId = new Types.ObjectId(
        createHash("sha256")
          .update(JSON.stringify([
            input.organizationId,
            idempotencyKey,
          ]))
          .digest("hex")
          .slice(0, 24)
      );

      await VoiceConversation.create(
        [{
          _id: conversationId,
          organization,
          voiceAgent: agent._id,
          provider: "gemini",
          channel: "phone",
          direction: "outbound",
          language: agent.language,
          status: "initiated",
          outcome: "pending",
          analysisStatus: "skipped",
          summary:
            "Simulated campaign call. No actual conversation.",
          createdBy: run.triggeredBy,
        }],
        { session }
      );

      const [call] = await VoiceCall.create(
        [{
          organization,
          voiceAgent: agent._id,
          conversation: conversationId,
          campaign: campaign._id,
          run: run._id,
          runRecipient: recipient._id,
          contact: recipient.contact,
          attemptNumber,
          telephonyProvider: "mock",
          aiProvider: "gemini",
          idempotencyKey,
          direction: "outbound",
          fromNumber: "",
          toNumber: recipient.phoneNumber,
          simulated: true,
          status: "queued",
          maxDurationSeconds:
            campaign.maxCallDurationSeconds,
          durationSeconds: 0,
          billableSeconds: 0,
          createdBy: run.triggeredBy,
        }],
        { session }
      );

      return call;
    },

    "telephone_simulation"
  );
}

export async function initiateCampaignMockCall(
  input: PrepareCampaignCallInput
) {
  const prepared = await prepareCampaignMockCall(input);

  if (prepared.providerCallId || prepared.status !== "queued") {
    return prepared;
  }

  if (
    process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED !== "true"
  ) {
    throw new Error("Telephone campaign simulation is disabled.");
  }

  const provider = getTelephonyProvider("mock");

  if (!provider.capabilities.simulated) {
    throw new Error("Only simulated calls are permitted.");
  }

  return withVoiceRunTransaction(
    input.runId,
    input.organizationId,
    input.executionToken,

    async session => {
      const call = await VoiceCall.findOne({
        _id: prepared._id,
        organization: input.organizationId,
        run: input.runId,
        runRecipient: input.runRecipientId,
        telephonyProvider: "mock",
        simulated: true,
      }).session(session);

      if (!call) {
        throw new Error("Prepared call not found.");
      }

      if (call.providerCallId || call.status !== "queued") {
        return call;
      }

      const recipient =
        await VoiceCampaignRunRecipient.exists({
          _id: input.runRecipientId,
          organization: input.organizationId,
          run: input.runId,
          status: "processing",
          mode: "telephone_simulation",
          workerId: VOICE_WORKER_ID,
          executionToken: input.executionToken,
        }).session(session);

      if (!recipient) {
        throw new VoiceLeaseLostError();
      }

      const campaign = await VoiceCampaign.findOne({
        _id: call.campaign,
        organization: input.organizationId,
        executionMode: "telephone_simulation",
        status: "running",
      }).session(session);

      if (!campaign) {
        throw new VoiceLeaseLostError();
      }

      const now = new Date();
      const day = getISTDayBounds(now);

      const callsToday = await VoiceCall.countDocuments({
        organization: input.organizationId,
        campaign: campaign._id,
        telephonyProvider: "mock",
        simulated: true,
        initiatedAt: {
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

      const result = await provider.createCall({
        organizationId: input.organizationId,
        voiceAgentId: call.voiceAgent.toString(),
        conversationId: call.conversation!.toString(),
        campaignId: call.campaign!.toString(),
        runId: input.runId,
        recipientId: input.runRecipientId,
        from: call.fromNumber,
        to: call.toNumber,
        idempotencyKey: call.idempotencyKey,
        maxDurationSeconds: call.maxDurationSeconds,
      });

      if (
        result.provider !== "mock" ||
        !result.simulated
      ) {
        throw new Error("Invalid simulated call result.");
      }

      const updated = await VoiceCall.findOneAndUpdate(
        {
          _id: call._id,
          organization: input.organizationId,
          status: "queued",
          providerCallId: "",
        },
        {
          $set: {
            providerCallId: result.providerCallId,
            status: result.status,
            initiatedAt: result.createdAt,
            lastEventAt: result.createdAt,
            billableSeconds: 0,
          },
        },
        {
          session,
          returnDocument: "after",
          runValidators: true,
        }
      );

      if (!updated) {
        throw new Error("Unable to initiate prepared call.");
      }

      return updated;
    },

    "telephone_simulation"
  );
}
