import { Organization } from "../../models/Organization.js";
import { VoiceSuppression } from "../../models/VoiceSuppression.js";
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

function requirePlivoCampaignExecutionEnabled() {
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

}

async function validatePlivoCampaignContact(
  input: AuthorizationInput
) {
  const destination = "+" + input.snapshotPhoneNumber;

  if (!/^\+91[0-9]{10}$/.test(destination)) {
    throw new Error("Select a contact with a valid Indian telephone number.");
  }

  for (const id of [input.organizationId, input.contactId]) {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw new Error("Invalid contact reference.");
    }
  }

  if (!await Organization.exists({
    _id: input.organizationId,
    status: "active",
  }).session(input.session ?? null)) {
    throw new Error("Organization is inactive or unavailable.");
  }

  const contact = await Contact.findOne({
    _id: input.contactId,
    organization: input.organizationId,
    phoneNumber: destination.slice(1),
    isActive: true,
    consentStatus: { $ne: "opted_out" },
    voiceConsentStatus: "opted_in",
    voiceConsentSource: { $type: "string", $regex: /\S/ },
    voiceConsentAt: {
      $type: "date",
      $lte: new Date(),
    },
  })
    .session(input.session ?? null)
 .select("_id organization phoneNumber")
    .lean();

  if (!contact) {
    throw new Error("Active opted-in pilot contact is required.");
  }

  if (await VoiceSuppression.exists({
    organization: input.organizationId,
    phoneNumber: input.snapshotPhoneNumber,
  }).session(input.session ?? null)) {
    throw new Error("Customer has opted out of voice calls.");
  }

  return {
    contact,
    toNumber: destination,
  };
}


export async function authorizePlivoCampaignContact(
  input: AuthorizationInput
) {
  requirePlivoCampaignExecutionEnabled();
  return validatePlivoCampaignContact(input);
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
        phoneNumber: input.toNumber.replace(/^\+/, ""),
        mode: "telephone_live",
        status: "processing",
      }),
    ]);

    return Boolean(campaign && run && recipient);
  } catch {
    return false;
  }
}


export async function validatePlivoCampaignContacts(input: {
  organizationId: string;
  contacts: {
    contactId: string;
    snapshotPhoneNumber: string;
  }[];
  session?: ClientSession;
}) {
  if (!input.contacts.length || input.contacts.length > 10000) {
    throw new Error("Invalid campaign recipient count.");
  }

  // Validate contact eligibility independently of execution settings.
  await validatePlivoCampaignContact({
    organizationId: input.organizationId,
    ...input.contacts[0],
    session: input.session,
  });

  const ids = input.contacts.map(item => item.contactId);

  if (new Set(ids).size !== ids.length) {
    throw new Error("Duplicate campaign contacts are not allowed.");
  }

  const contacts = await Contact.find({
    _id: { $in: ids },
    organization: input.organizationId,
    isActive: true,
    consentStatus: { $ne: "opted_out" },
    voiceConsentStatus: "opted_in",
    voiceConsentSource: { $type: "string", $regex: /\S/ },
    voiceConsentAt: {
      $type: "date",
      $lte: new Date(),
    },
  })
    .session(input.session ?? null)
 .select("_id phoneNumber")
    .lean();

  if (await VoiceSuppression.exists({
    organization: input.organizationId,
    phoneNumber: {
      $in: input.contacts.map(item => item.snapshotPhoneNumber),
    },
  }).session(input.session ?? null)) {
    throw new Error("One or more customers have opted out of voice calls.");
  }

  const numbers = new Map(
    contacts.map(contact => [
      String(contact._id),
      contact.phoneNumber,
    ])
  );

  for (const item of input.contacts) {
    if (
      !/^91[0-9]{10}$/.test(item.snapshotPhoneNumber) ||
      numbers.get(item.contactId) !== item.snapshotPhoneNumber
    ) {
      throw new Error(
        "One or more contacts are inactive, opted out or have an invalid telephone number."
      );
    }
  }
}


export async function authorizePlivoCampaignContacts(
  input: Parameters<typeof validatePlivoCampaignContacts>[0]
) {
  requirePlivoCampaignExecutionEnabled();
  return validatePlivoCampaignContacts(input);
}
