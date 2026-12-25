import VoiceCampaign from "../../models/VoiceCampaign.js";
import VoiceCampaignRun from "../../models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../../models/VoiceCampaignRunRecipient.js";
import type { ClientSession } from "mongoose";
import Contact from "../../models/Contact.js";

interface AuthorizationInput {
  organizationId: string;
  contactId: string;
  snapshotPhoneNumber: string;
  session?: ClientSession;
}

export async function authorizePlivoCampaignContact(
  input: AuthorizationInput
) {
  if (
    process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED !== "true" ||
    process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED !== "true" ||
    process.env.VOICE_TELEPHONY_ENABLED !== "true" ||
    process.env.VOICE_TELEPHONY_LIVE_ENABLED !== "true" ||
    process.env.PLIVO_LIVE_TEST_ENABLED !== "true" ||
    process.env.PLIVO_AUDIO_STREAM_ENABLED !== "true"
  ) {
    throw new Error("Live telephone campaigns are disabled.");
  }

  const destination =
    process.env.PLIVO_TEST_TO_NUMBER?.trim() || "";

  if (!/^\+91[0-9]{10}$/.test(destination)) {
    throw new Error("Authorized pilot number is not configured.");
  }

  if (input.snapshotPhoneNumber !== destination.slice(1)) {
    throw new Error("Contact is outside the authorized pilot.");
  }

  for (const id of [input.organizationId, input.contactId]) {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw new Error("Invalid contact reference.");
    }
  }

  const contact = await Contact.findOne({
    _id: input.contactId,
    organization: input.organizationId,
    phoneNumber: destination.slice(1),
    isActive: true,
    optedIn: true,
    consentStatus: "opted_in",
    consentApprovedAt: {
      $ne: null,
      $lte: new Date(),
    },
  })
    .session(input.session ?? null)
    .select("_id organization phoneNumber")
    .lean();

  if (!contact) {
    throw new Error("Active contact with approved consent is required.");
  }

  return {
    contact,
    toNumber: destination,
  };
}


export function plivoCallScope(includeCampaigns: boolean) {
  const individual = {
    campaign: null,
    run: null,
    runRecipient: null,
  };

  const campaign = {
    campaign: { $type: "objectId" as const },
    run: { $type: "objectId" as const },
    runRecipient: { $type: "objectId" as const },
    contact: { $type: "objectId" as const },
    attemptNumber: 1,
  };

  return {
    $or: includeCampaigns
      ? [individual, campaign]
      : [individual],
  };
}

export async function canSpeakOnPlivoCampaignCall(input: {
  organizationId: string;
  campaignId: string;
  runId: string;
  recipientId: string;
  contactId: string;
  toNumber: string;
}): Promise<boolean> {
  try {
    await authorizePlivoCampaignContact({
      organizationId: input.organizationId,
      contactId: input.contactId,
      snapshotPhoneNumber: input.toNumber.startsWith("+")
        ? input.toNumber.slice(1)
        : input.toNumber,
    });

    const [campaign, run, recipient] = await Promise.all([
      VoiceCampaign.exists({
        _id: input.campaignId,
        organization: input.organizationId,
        executionMode: "telephone_live",
        status: "running",
      }),

      VoiceCampaignRun.exists({
        _id: input.runId,
        organization: input.organizationId,
        campaign: input.campaignId,
        mode: "telephone_live",
        status: "running",
      }),

      VoiceCampaignRunRecipient.exists({
        _id: input.recipientId,
        organization: input.organizationId,
        campaign: input.campaignId,
        run: input.runId,
        contact: input.contactId,
        mode: "telephone_live",
        status: "processing",
      }),
    ]);

    return Boolean(campaign && run && recipient);
  } catch {
    return false;
  }
}
