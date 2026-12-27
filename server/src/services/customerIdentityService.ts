import mongoose, {
  Types,
  type ClientSession,
} from "mongoose";

import Contact from "../models/Contact.js";
import { Organization } from "../models/Organization.js";
import {
  EmailAudienceContact,
} from "../models/EmailCampaignModels.js";
import {
  CustomerIdentity,
} from "../models/CustomerIdentity.js";

export type CustomerSource = "shared" | "audience";

type IdentityRow = {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  contact?: Types.ObjectId | null;
  audienceContact?: Types.ObjectId | null;
};

type SourceRow = {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  name?: string;
  email?: string;
  isActive?: boolean;
};

export type CustomerIdentityResult = {
  identityId: string;
  contactId: string | null;
  audienceContactId: string | null;
  status: "single_source" | "linked" | "review_required";
  reviewReason?: string;
};

export class CustomerIdentityError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "CustomerIdentityError";
  }
}

function objectId(value: string, label: string) {
  if (!/^[a-f0-9]{24}$/i.test(value)) {
    throw new CustomerIdentityError(
      400, "Invalid " + label + "."
    );
  }

  return new Types.ObjectId(value);
}

export function normalizeCustomerEmail(value: unknown) {
  if (typeof value !== "string") return "";

  const email = value.trim().toLowerCase();

  return email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? email : "";
}

function normalizeName(value?: string) {
  return (value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sameId(
  left?: Types.ObjectId | null,
  right?: Types.ObjectId | null
) {
  return Boolean(left && right && String(left) === String(right));
}

function result(
  identity: IdentityRow,
  reviewReason?: string
): CustomerIdentityResult {
  return {
    identityId: String(identity._id),
    contactId: identity.contact
      ? String(identity.contact) : null,
    audienceContactId: identity.audienceContact
      ? String(identity.audienceContact) : null,
    status: reviewReason
      ? "review_required"
      : identity.contact && identity.audienceContact
        ? "linked"
        : "single_source",
    ...(reviewReason ? { reviewReason } : {}),
  };
}

let indexesReady: Promise<unknown> | null = null;

function ensureIdentityIndexes() {
  if (!indexesReady) {
    indexesReady = CustomerIdentity.createIndexes()
      .catch(error => {
        indexesReady = null;
        throw error;
      });
  }

  return indexesReady;
}

async function findIdentity(
  organization: Types.ObjectId,
  source: CustomerSource,
  sourceId: Types.ObjectId,
  session: ClientSession
) {
  return await CustomerIdentity.findOne({
    organization,
    [source === "shared" ? "contact" : "audienceContact"]:
      sourceId,
  }).session(session).lean() as unknown as IdentityRow | null;
}

async function createIdentity(
  organization: Types.ObjectId,
  contact: Types.ObjectId | null,
  audienceContact: Types.ObjectId | null,
  actor: Types.ObjectId | null,
  session: ClientSession
) {
  const linked = Boolean(contact && audienceContact);

  const [created] = await CustomerIdentity.create([{
    organization,
    contact,
    audienceContact,
    linkMethod: linked ? "email_match" : "single_source",
    linkedAt: linked ? new Date() : null,
    createdBy: actor,
    updatedBy: actor,
  }], { session });

  return created.toObject() as IdentityRow;
}

async function resolveInsideTransaction(
  organization: Types.ObjectId,
  source: CustomerSource,
  sourceId: Types.ObjectId,
  actor: Types.ObjectId | null,
  session: ClientSession
): Promise<CustomerIdentityResult> {

  if (!await Organization.exists({
    _id: organization,
    status: "active",
  }).session(session)) {
    throw new CustomerIdentityError(
      404, "Active organization not found."
    );
  }

  const filter = {
    _id: sourceId,
    organization,
    isActive: true,
  };

  const sourceContact = (
    source === "shared"
      ? await Contact.findOne(filter)
          .select("_id organization name email isActive")
          .session(session).lean()
      : await EmailAudienceContact.findOne(filter)
          .select("_id organization name email isActive")
          .session(session).lean()
  ) as unknown as SourceRow | null;

  if (!sourceContact) {
    throw new CustomerIdentityError(
      404, "Active contact not found in this organization."
    );
  }

  const ownIdentity = await findIdentity(
    organization,
    source,
    sourceId,
    session
  );

  async function singleSource(reason?: string) {
    const identity = ownIdentity || await createIdentity(
      organization,
      source === "shared" ? sourceId : null,
      source === "audience" ? sourceId : null,
      actor,
      session
    );

    // Never silently unlink an existing linked identity.
    return result(
      identity,
      reason || (
        identity.contact && identity.audienceContact
          ? "Existing link requires review."
          : undefined
      )
    );
  }

  const email = normalizeCustomerEmail(sourceContact.email);

  if (!email) {
    return singleSource();
  }

  const matchingEmail = {
    organization,
    isActive: true,
    email: {
      $regex: "^" + escapeRegex(email) + "$",
      $options: "i",
    },
  };

  // A limit of two is sufficient to detect ambiguity.
  // Operations are sequential inside the transaction.

  const masterMatches = await Contact.find(matchingEmail)
    .select("_id organization name email isActive")
    .limit(2)
    .session(session)
    .lean() as unknown as SourceRow[];

  const audienceMatches =
    await EmailAudienceContact.find(matchingEmail)
      .select("_id organization name email isActive")
      .limit(2)
      .session(session)
      .lean() as unknown as SourceRow[];

  if (masterMatches.length > 1 ||
      audienceMatches.length > 1) {
    return singleSource(
      "Multiple active contacts share this email address."
    );
  }

  if (
    masterMatches.length !== 1 ||
    audienceMatches.length !== 1
  ) {
    return singleSource();
  }

  const master = masterMatches[0];
  const audience = audienceMatches[0];

  const masterName = normalizeName(master.name);
  const audienceName = normalizeName(audience.name);

  if (
    masterName &&
    audienceName &&
    masterName !== audienceName
  ) {
    return singleSource(
      "Matching email but different customer names."
    );
  }

  const masterIdentity = await findIdentity(
    organization,
    "shared",
    master._id,
    session
  );

  const audienceIdentity = await findIdentity(
    organization,
    "audience",
    audience._id,
    session
  );

  // Existing identities may already have group memberships.
  // Do not silently merge them or change their references.

  if (
    masterIdentity &&
    audienceIdentity &&
    !sameId(masterIdentity._id, audienceIdentity._id)
  ) {
    return singleSource(
      "Matching contacts already have separate identities."
    );
  }

  const existing = masterIdentity || audienceIdentity;

  if (!existing) {
    return result(await createIdentity(
      organization,
      master._id,
      audience._id,
      actor,
      session
    ));
  }

  if (
    (existing.contact &&
      !sameId(existing.contact, master._id)) ||
    (existing.audienceContact &&
      !sameId(existing.audienceContact, audience._id))
  ) {
    return singleSource(
      "An existing customer link requires manual review."
    );
  }

  if (existing.contact && existing.audienceContact) {
    return result(existing);
  }

  const updated = await CustomerIdentity.findOneAndUpdate(
    {
      _id: existing._id,
      organization,
      contact: existing.contact || null,
      audienceContact: existing.audienceContact || null,
    },
    {
      $set: {
        contact: master._id,
        audienceContact: audience._id,
        linkMethod: "email_match",
        linkedAt: new Date(),
        updatedBy: actor,
      },
    },
    {
      new: true,
      runValidators: true,
      session,
    }
  ).lean() as unknown as IdentityRow | null;

  if (!updated) {
    throw new CustomerIdentityError(
      409, "Customer identity changed. Please retry."
    );
  }

  return result(updated);
}

export async function resolveCustomerIdentity(
  organizationId: string,
  source: CustomerSource,
  sourceContactId: string,
  actorId?: string
): Promise<CustomerIdentityResult> {

  if (source !== "shared" && source !== "audience") {
    throw new CustomerIdentityError(
      400, "Invalid contact source."
    );
  }

  const organization = objectId(
    organizationId, "organization ID"
  );

  const sourceId = objectId(
    sourceContactId, "contact ID"
  );

  const actor = actorId
    ? objectId(actorId, "user ID")
    : null;

  await ensureIdentityIndexes();

  // Duplicate index conflicts can occur if two requests
  // resolve the same customer concurrently.

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await mongoose.connection.transaction(
        session => resolveInsideTransaction(
          organization,
          source,
          sourceId,
          actor,
          session
        )
      );
    } catch (error) {
      const code = (error as { code?: number })?.code;

      if (code !== 11000 || attempt === 2) {
        throw error;
      }
    }
  }

  throw new CustomerIdentityError(
    409, "Unable to resolve customer identity."
  );
}
