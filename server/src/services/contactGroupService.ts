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
import {
  ContactGroup,
} from "../models/ContactGroup.js";
import {
  ContactGroupMember,
} from "../models/ContactGroupMember.js";
import {
  normalizeCustomerEmail,
} from "./customerIdentityService.js";

export class ContactGroupError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "ContactGroupError";
  }
}

type GroupInput = {
  name: string;
  description?: string;
  color?: string;
};

type IdentityRow = {
  _id: Types.ObjectId;
  contact?: Types.ObjectId | null;
  audienceContact?: Types.ObjectId | null;
};

type SourceRow = {
  _id: Types.ObjectId;
  email?: string;
  name?: string;
  isActive: boolean;
};

let indexesReady: Promise<unknown> | null = null;

function ensureIndexes() {
  if (!indexesReady) {
    indexesReady = Promise.all([
      ContactGroup.createIndexes(),
      ContactGroupMember.createIndexes(),
    ]).catch(error => {
      indexesReady = null;
      throw error;
    });
  }

  return indexesReady;
}

function id(value: string, label: string) {
  if (typeof value !== "string" ||
      !/^[a-f0-9]{24}$/i.test(value)) {
    throw new ContactGroupError(
      400, "Invalid " + label + "."
    );
  }

  return new Types.ObjectId(value);
}

function uniqueIds(
  values: string[],
  label: string,
  maximum: number
) {
  if (
    !Array.isArray(values) ||
    values.length === 0 ||
    values.length > maximum
  ) {
    throw new ContactGroupError(
      400,
      "Select between 1 and " + maximum + " " + label + "."
    );
  }

  return [...new Set(values.map(value =>
    String(id(value, label))
  ))].map(value => new Types.ObjectId(value));
}

function cleanGroup(input: GroupInput) {
  const name = typeof input.name === "string"
    ? input.name.trim() : "";

  const description =
    typeof input.description === "string"
      ? input.description.trim() : "";

  const color = input.color || "#008B69";

  if (name.length < 2 || name.length > 150) {
    throw new ContactGroupError(
      400, "Group name must contain 2 to 150 characters."
    );
  }

  if (description.length > 1000) {
    throw new ContactGroupError(
      400, "Group description is too long."
    );
  }

  if (!/^#[a-f0-9]{6}$/i.test(color)) {
    throw new ContactGroupError(400, "Invalid group colour.");
  }

  return {
    name,
    nameKey: name.toLowerCase(),
    description,
    color,
  };
}

function boundedInteger(
  value: number,
  fallback: number,
  maximum: number
) {
  return Number.isInteger(value) && value >= 1
    ? Math.min(value, maximum)
    : fallback;
}

async function requireOrganization(
  organization: Types.ObjectId,
  session?: ClientSession
) {
  if (!await Organization.exists({
    _id: organization,
    status: "active",
  }).session(session ?? null)) {
    throw new ContactGroupError(
      404, "Active organization not found."
    );
  }
}

function translateDuplicate(error: unknown): never {
  if ((error as { code?: number })?.code === 11000) {
    throw new ContactGroupError(
      409, "A group with this name already exists."
    );
  }

  throw error;
}

export async function createContactGroup(
  organizationId: string,
  actorId: string,
  input: GroupInput
) {
  const organization = id(organizationId, "organization ID");
  const actor = id(actorId, "user ID");
  const values = cleanGroup(input);

  await requireOrganization(organization);
  await ensureIndexes();

  try {
    return await ContactGroup.create({
      organization,
      ...values,
      groupType: "manual",
      status: "active",
      createdBy: actor,
      updatedBy: actor,
    });
  } catch (error) {
    translateDuplicate(error);
  }
}

export async function updateContactGroup(
  organizationId: string,
  groupId: string,
  actorId: string,
  input: GroupInput
) {
  const organization = id(organizationId, "organization ID");
  const group = id(groupId, "group ID");
  const actor = id(actorId, "user ID");
  const values = cleanGroup(input);

  await requireOrganization(organization);
  await ensureIndexes();

  try {
    const updated = await ContactGroup.findOneAndUpdate(
      {
        _id: group,
        organization,
        status: "active",
      },
      {
        $set: {
          ...values,
          updatedBy: actor,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (!updated) {
      throw new ContactGroupError(
        404, "Active contact group not found."
      );
    }

    return updated;
  } catch (error) {
    translateDuplicate(error);
  }
}

export async function setContactGroupStatus(
  organizationId: string,
  groupId: string,
  actorId: string,
  status: "active" | "archived"
) {
  if (status !== "active" && status !== "archived") {
    throw new ContactGroupError(400, "Invalid group status.");
  }

  const organization = id(organizationId, "organization ID");
  const group = id(groupId, "group ID");
  const actor = id(actorId, "user ID");

  await requireOrganization(organization);
  await ensureIndexes();

  const updated = await ContactGroup.findOneAndUpdate(
    {
      _id: group,
      organization,
    },
    {
      $set: {
        status,
        updatedBy: actor,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  ).lean();

  if (!updated) {
    throw new ContactGroupError(404, "Contact group not found.");
  }

  return updated;
}

export async function listContactGroups(
  organizationId: string,
  options: {
    page?: number;
    limit?: number;
    search?: string;
    includeArchived?: boolean;
  } = {}
) {
  const organization = id(organizationId, "organization ID");

  await requireOrganization(organization);

  const page = boundedInteger(options.page ?? 1, 1, 10000);
  const limit = boundedInteger(options.limit ?? 25, 25, 100);

  const search = (options.search || "").trim().slice(0, 150)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const filter = {
    organization,
    ...(options.includeArchived
      ? {}
      : { status: "active" }),
    ...(search
      ? { name: { $regex: search, $options: "i" } }
      : {}),
  };

  const [groups, total] = await Promise.all([
    ContactGroup.find(filter)
      .sort({ name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    ContactGroup.countDocuments(filter),
  ]);

  const groupIds = groups.map(group => group._id);

  const counts = await ContactGroupMember.aggregate([
    {
      $match: {
        organization,
        group: { $in: groupIds },
      },
    },
    {
      $group: {
        _id: "$group",
        total: { $sum: 1 },
      },
    },
  ]);

  const countMap = new Map(
    counts.map(row => [String(row._id), row.total])
  );

  return {
    items: groups.map(group => ({
      ...group,
      memberCount: countMap.get(String(group._id)) || 0,
    })),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

async function loadSources(
  organization: Types.ObjectId,
  identities: IdentityRow[],
  session?: ClientSession
) {
  const contactIds = identities.flatMap(identity =>
    identity.contact ? [identity.contact] : []
  );

  const audienceIds = identities.flatMap(identity =>
    identity.audienceContact
      ? [identity.audienceContact] : []
  );

  // Sequential operations also support transactional callers.

  const contacts = await Contact.find({
    organization,
    _id: { $in: contactIds },
  }).select("_id name email isActive")
    .session(session ?? null)
    .lean() as unknown as SourceRow[];

  const audience = await EmailAudienceContact.find({
    organization,
    _id: { $in: audienceIds },
  }).select("_id name email isActive")
    .session(session ?? null)
    .lean() as unknown as SourceRow[];

  return {
    contacts: new Map(
      contacts.map(item => [String(item._id), item])
    ),
    audience: new Map(
      audience.map(item => [String(item._id), item])
    ),
  };
}

function validIdentity(
  identity: IdentityRow,
  sources: Awaited<ReturnType<typeof loadSources>>
) {
  const contact = identity.contact
    ? sources.contacts.get(String(identity.contact))
    : undefined;

  const audience = identity.audienceContact
    ? sources.audience.get(String(identity.audienceContact))
    : undefined;

  // Every existing reference must still belong to this
  // organization and resolve to a valid source record.

  if (
    (identity.contact && !contact) ||
    (identity.audienceContact && !audience) ||
    (!contact && !audience)
  ) {
    return false;
  }

  if (contact && audience) {
    const masterEmail = normalizeCustomerEmail(contact.email);
    const audienceEmail = normalizeCustomerEmail(audience.email);

    if (!masterEmail || masterEmail !== audienceEmail) {
      return false;
    }

    const left = (contact.name || "")
      .trim().replace(/\s+/g, " ").toLowerCase();

    const right = (audience.name || "")
      .trim().replace(/\s+/g, " ").toLowerCase();

    if (left && right && left !== right) {
      return false;
    }
  }

  return Boolean(contact?.isActive || audience?.isActive);
}

async function lockActiveGroup(
  organization: Types.ObjectId,
  group: Types.ObjectId,
  actor: Types.ObjectId,
  session: ClientSession
) {
  // Updating the group serializes membership changes
  // against concurrent archive operations.

  const locked = await ContactGroup.findOneAndUpdate(
    {
      _id: group,
      organization,
      status: "active",
    },
    {
      $set: { updatedBy: actor },
      $currentDate: { updatedAt: true },
    },
    {
      new: true,
      session,
      timestamps: false,
    }
  );

  if (!locked) {
    throw new ContactGroupError(
      404, "Active contact group not found."
    );
  }
}

export async function addContactGroupMembers(
  organizationId: string,
  groupId: string,
  actorId: string,
  identityIds: string[]
) {
  const organization = id(organizationId, "organization ID");
  const group = id(groupId, "group ID");
  const actor = id(actorId, "user ID");
  const identities = uniqueIds(identityIds, "customers", 500);

  await ensureIndexes();

  return mongoose.connection.transaction(async session => {
    await requireOrganization(organization, session);

    await lockActiveGroup(
      organization, group, actor, session
    );

    const customers = await CustomerIdentity.find({
      organization,
      _id: { $in: identities },
    }).session(session).lean() as unknown as IdentityRow[];

    if (customers.length !== identities.length) {
      throw new ContactGroupError(
        400,
        "One or more customers do not belong to this organization."
      );
    }

    const sources = await loadSources(
      organization, customers, session
    );

    if (customers.some(item => !validIdentity(item, sources))) {
      throw new ContactGroupError(
        409,
        "One or more customer identities are inactive or require review."
      );
    }

    const result = await ContactGroupMember.bulkWrite(
      identities.map(identity => ({
        updateOne: {
          filter: {
            organization,
            group,
            identity,
          },
          update: {
            $setOnInsert: {
              organization,
              group,
              identity,
              addedBy: actor,
            },
          },
          upsert: true,
        },
      })),
      { session, ordered: true }
    );

    return {
      requested: identities.length,
      added: result.upsertedCount,
      existing: identities.length - result.upsertedCount,
    };
  });
}

export async function removeContactGroupMembers(
  organizationId: string,
  groupId: string,
  actorId: string,
  identityIds: string[]
) {
  const organization = id(organizationId, "organization ID");
  const group = id(groupId, "group ID");
  const actor = id(actorId, "user ID");
  const identities = uniqueIds(identityIds, "customers", 500);

  return mongoose.connection.transaction(async session => {
    await requireOrganization(organization, session);

    await lockActiveGroup(
      organization, group, actor, session
    );

    const result = await ContactGroupMember.deleteMany({
      organization,
      group,
      identity: { $in: identities },
    }).session(session);

    return {
      removed: result.deletedCount,
    };
  });
}

export async function listContactGroupMembers(
  organizationId: string,
  groupId: string,
  pageNumber = 1,
  pageSize = 25
) {
  const organization = id(organizationId, "organization ID");
  const group = id(groupId, "group ID");

  await requireOrganization(organization);

  if (!await ContactGroup.exists({
    _id: group,
    organization,
  })) {
    throw new ContactGroupError(404, "Contact group not found.");
  }

  const page = boundedInteger(pageNumber, 1, 10000);
  const limit = boundedInteger(pageSize, 25, 100);

  const filter = { organization, group };

  const [members, total] = await Promise.all([
    ContactGroupMember.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    ContactGroupMember.countDocuments(filter),
  ]);

  const identities = await CustomerIdentity.find({
    organization,
    _id: { $in: members.map(member => member.identity) },
  }).lean() as unknown as IdentityRow[];

  const identityMap = new Map(
    identities.map(identity => [
      String(identity._id), identity,
    ])
  );

  const sources = await loadSources(organization, identities);

  return {
    items: members.map(member => {
      const identity = identityMap.get(String(member.identity));

      const contact = identity?.contact
        ? sources.contacts.get(String(identity.contact))
        : undefined;

      const audience = identity?.audienceContact
        ? sources.audience.get(String(identity.audienceContact))
        : undefined;

      return {
        membershipId: String(member._id),
        identityId: String(member.identity),
        name: contact?.name || audience?.name || "",
        email: contact?.email || audience?.email || "",
        reviewRequired: !identity ||
          !validIdentity(identity, sources),
      };
    }),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

// Resolve distinct customer references only.
// This does NOT authorize sending or grant channel consent.

export async function resolveContactGroupCandidates(
  organizationId: string,
  groupIds: string[]
) {
  const organization = id(organizationId, "organization ID");
  const groups = uniqueIds(groupIds, "groups", 100);

  await requireOrganization(organization);

  const activeGroups = await ContactGroup.countDocuments({
    organization,
    _id: { $in: groups },
    status: "active",
  });

  if (activeGroups !== groups.length) {
    throw new ContactGroupError(
      400, "One or more contact groups are unavailable."
    );
  }

  const maximum = 10000;

  const members = await ContactGroupMember.aggregate([
    {
      $match: {
        organization,
        group: { $in: groups },
      },
    },
    { $group: { _id: "$identity" } },
    { $limit: maximum + 1 },
  ]);

  if (members.length > maximum) {
    throw new ContactGroupError(
      400,
      "Selected groups exceed 10000 customers. Select smaller groups."
    );
  }

  const identities = await CustomerIdentity.find({
    organization,
    _id: { $in: members.map(member => member._id) },
  }).lean() as unknown as IdentityRow[];

  const sources = await loadSources(
    organization, identities
  );

  const valid = identities.filter(identity =>
    validIdentity(identity, sources)
  );

  return {
    totalIdentities: members.length,
    validIdentities: valid.length,
    skipped: members.length - valid.length,
    customers: valid.map(identity => ({
      identityId: String(identity._id),

      contactId: identity.contact &&
        sources.contacts.get(String(identity.contact))?.isActive
          ? String(identity.contact) : null,

      audienceContactId: identity.audienceContact &&
        sources.audience.get(
          String(identity.audienceContact)
        )?.isActive
          ? String(identity.audienceContact) : null,
    })),
  };
}
