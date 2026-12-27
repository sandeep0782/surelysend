import DirectoryWhatsAppSuppression from "../models/WhatsAppSuppression.js";
import { EmailSuppression as DirectoryEmailSuppression } from "../models/EmailCampaignModels.js";
import { VoiceSuppression as DirectoryVoiceSuppression } from "../models/VoiceSuppression.js";

import {
  Types,
  type PipelineStage,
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
  CustomerIdentityError,
  normalizeCustomerEmail,
  resolveCustomerIdentity,
  type CustomerSource,
} from "./customerIdentityService.js";

function objectId(value: string, label: string) {
  if (!/^[a-f0-9]{24}$/i.test(value)) {
    throw new CustomerIdentityError(
      400, "Invalid " + label + "."
    );
  }

  return new Types.ObjectId(value);
}

async function requireOrganization(organization: Types.ObjectId) {
  if (!await Organization.exists({
    _id: organization,
    status: "active",
  })) {
    throw new CustomerIdentityError(
      404, "Active organization not found."
    );
  }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Explicit, repeatable synchronization.
// Existing contact records are never modified.

export async function synchronizeCustomerDirectory(
  organizationId: string,
  actorId: string,
  source: CustomerSource,
  cursor?: string,
  requestedLimit = 250
) {
  const organization = objectId(
    organizationId, "organization ID"
  );

  await requireOrganization(organization);

  if (source !== "shared" && source !== "audience") {
    throw new CustomerIdentityError(
      400, "Invalid contact source."
    );
  }

  const limit = Math.max(
    1, Math.min(requestedLimit, 250)
  );

  const filter = {
    organization,
    isActive: true,
    ...(cursor
      ? {
        _id: {
          $gt: objectId(cursor, "cursor"),
        },
      }
      : {}),
  };

  const records = (
    source === "shared"
      ? await Contact.find(filter)
          .select("_id")
          .sort({ _id: 1 })
          .limit(limit + 1)
          .lean()
      : await EmailAudienceContact.find(filter)
          .select("_id")
          .sort({ _id: 1 })
          .limit(limit + 1)
          .lean()
  ) as unknown as Array<{ _id: Types.ObjectId }>;

  const batch = records.slice(0, limit);

  let linked = 0;
  let singleSource = 0;
  let reviewRequired = 0;
  let skipped = 0;

  const reviews: Array<{
    contactId: string;
    reason: string;
  }> = [];

  const concurrency = 10;

  for (let offset = 0; offset < batch.length; offset += concurrency) {
    const results = await Promise.allSettled(
      batch.slice(offset, offset + concurrency).map(async record => {
    try {
      const result = await resolveCustomerIdentity(
        organizationId,
        source,
        String(record._id),
        actorId
      );

      if (result.status === "linked") {
        linked++;
      } else if (result.status === "review_required") {
        reviewRequired++;

        reviews.push({
          contactId: String(record._id),
          reason: result.reviewReason || "Review required.",
        });
      } else {
        singleSource++;
      }
    } catch (error) {
      if (
        error instanceof CustomerIdentityError &&
        error.statusCode === 404
      ) {
        skipped++;
        return;
      }

      // Do not silently skip database or operational errors.
      // A failed batch can be retried safely.

      throw error;
    }
      })
    );

    for (const outcome of results) {
      if (outcome.status === "rejected") {
        throw outcome.reason;
      }
    }
  }

  return {
    source,
    processed: batch.length,
    linked,
    singleSource,
    reviewRequired,
    skipped,
    reviews,
    done: records.length <= limit,
    nextCursor:
      records.length > limit && batch.length
        ? String(batch[batch.length - 1]._id)
        : null,
  };
}

export async function listCustomerDirectory(
  organizationId: string,
  options: {
    page?: number;
    limit?: number;
    search?: string;
    groupId?: string;
    includeInactive?: boolean;
  } = {}
) {
  const organization = objectId(
    organizationId, "organization ID"
  );

  await requireOrganization(organization);

  const page = Math.max(1, Math.min(options.page || 1, 10000));
  const limit = Math.max(1, Math.min(options.limit || 25, 100));

  const pipeline: PipelineStage[] = [
    {
      $match: { organization },
    },
    {
      $lookup: {
        from: Contact.collection.name,
        let: { sourceId: "$contact" },
        pipeline: [
          {
            $match: {
              organization,
              $expr: {
                $eq: ["$_id", "$$sourceId"],
              },
            },
          },
          {
            $project: {
              name: 1,
              email: 1,
              phoneNumber: 1,
              city: 1,
              state: 1,
              emailOptedIn: 1,
              optedIn: 1,
              consentStatus: 1,
              isActive: 1,
            },
          },
        ],
        as: "master",
      },
    },
    {
      $lookup: {
        from: EmailAudienceContact.collection.name,
        let: { sourceId: "$audienceContact" },
        pipeline: [
          {
            $match: {
              organization,
              $expr: {
                $eq: ["$_id", "$$sourceId"],
              },
            },
          },
          {
            $project: {
              name: 1,
              email: 1,
              emailOptedIn: 1,
              isActive: 1,
            },
          },
        ],
        as: "audience",
      },
    },
    {
      $unwind: {
        path: "$master",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $unwind: {
        path: "$audience",
        preserveNullAndEmptyArrays: true,
      },
    },
  ];

  if (!options.includeInactive) {
    pipeline.push({
      $match: {
        $or: [
          { "master.isActive": true },
          { "audience.isActive": true },
        ],
      },
    });
  }

  if (options.search?.trim()) {
    const search = escapeRegex(
      options.search.trim().slice(0, 150)
    );

    pipeline.push({
      $match: {
        $or: [
          { "master.name": { $regex: search, $options: "i" } },
          { "master.email": { $regex: search, $options: "i" } },
          { "master.phoneNumber": { $regex: search } },
          { "audience.name": { $regex: search, $options: "i" } },
          { "audience.email": { $regex: search, $options: "i" } },
        ],
      },
    });
  }

  if (options.groupId) {
    const group = objectId(options.groupId, "group ID");

    if (!await ContactGroup.exists({
      _id: group,
      organization,
      status: "active",
    })) {
      throw new CustomerIdentityError(
        404, "Active contact group not found."
      );
    }

    pipeline.push(
      {
        $lookup: {
          from: ContactGroupMember.collection.name,
          let: { customerId: "$_id" },
          pipeline: [
            {
              $match: {
                organization,
                group,
                $expr: {
                  $eq: ["$identity", "$$customerId"],
                },
              },
            },
            { $limit: 1 },
          ],
          as: "selectedMembership",
        },
      },
      {
        $match: {
          "selectedMembership.0": { $exists: true },
        },
      }
    );
  }

  pipeline.push({
    $facet: {
      items: [
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        {
          $project: {
            organization: 0,
            selectedMembership: 0,
            createdBy: 0,
            updatedBy: 0,
          },
        },
      ],
      counts: [
        { $count: "total" },
      ],
    },
  });

  const [result] = await CustomerIdentity.aggregate(pipeline);

  const rows = result?.items || [];
  const total = result?.counts?.[0]?.total || 0;

  // Identify ambiguous email matches for the current page.

  const emails: string[] = [...new Set<string>(
    rows.flatMap((row: any) => [
      normalizeCustomerEmail(row.master?.email),
      normalizeCustomerEmail(row.audience?.email),
    ]).filter(Boolean)
  )];

  const patterns = emails.map(email =>
    new RegExp("^" + escapeRegex(email) + "$", "i")
  );

  const [masterMatches, audienceMatches] = await Promise.all([
    Contact.find({
      organization,
      isActive: true,
      email: { $in: patterns },
    }).select("email").lean(),

    EmailAudienceContact.find({
      organization,
      isActive: true,
      email: { $in: patterns },
    }).select("email").lean(),
  ]);

  function countEmails(records: Array<{ email?: string }>) {
    const counts = new Map<string, number>();

    for (const record of records) {
      const email = normalizeCustomerEmail(record.email);

      if (email) {
        counts.set(email, (counts.get(email) || 0) + 1);
      }
    }

    return counts;
  }

  const masterCounts = countEmails(masterMatches);
  const audienceCounts = countEmails(audienceMatches);

  const memberships = await ContactGroupMember.find({
    organization,
    identity: {
      $in: rows.map((row: any) => row._id),
    },
  }).select("group identity").lean();

  const groups = await ContactGroup.find({
    organization,
    status: "active",
    _id: {
      $in: memberships.map(item => item.group),
    },
  }).select("name color").lean();

  const groupMap = new Map(
    groups.map(group => [String(group._id), group])
  );

  const membershipsByIdentity = new Map<
    string, Array<{ _id: string; name: string; color: string }>
  >();

  for (const membership of memberships) {
    const group = groupMap.get(String(membership.group));

    if (!group) continue;

    const key = String(membership.identity);
    const items = membershipsByIdentity.get(key) || [];

    items.push({
      _id: String(group._id),
      name: group.name,
      color: group.color,
    });

    membershipsByIdentity.set(key, items);
  }

  const phones: string[] = [...new Set<string>(
    rows.map((row: any) => String(
      row.master?.phoneNumber || ""
    )).filter((phone: string) => Boolean(phone))
  )];

  const [waBlocks, emailBlocks, voiceBlocks] =
    await Promise.all([
      DirectoryWhatsAppSuppression.find({
        organization,
        phoneNumber: { $in: phones },
      }).select("phoneNumber").lean(),

      DirectoryEmailSuppression.find({
        organization,
        email: { $in: emails },
      }).select("email").lean(),

      DirectoryVoiceSuppression.find({
        organization,
        phoneNumber: { $in: phones },
      }).select("phoneNumber").lean(),
    ]);

  const suppressedWhatsApp = new Set<string>(
    waBlocks.map((item: any) => String(item.phoneNumber))
  );

  const suppressedEmails = new Set<string>(
    emailBlocks.map((item: any) =>
      normalizeCustomerEmail(item.email)
    )
  );

  const suppressedVoice = new Set<string>(
    voiceBlocks.map((item: any) => String(item.phoneNumber))
  );

  const items = rows.map((row: any) => {

    const master = row.master;
    const audience = row.audience;

    const masterEmail = normalizeCustomerEmail(master?.email);
    const audienceEmail = normalizeCustomerEmail(audience?.email);
    const email = masterEmail || audienceEmail;

    const masterName = (master?.name || "")
      .trim().replace(/\s+/g, " ").toLowerCase();

    const audienceName = (audience?.name || "")
      .trim().replace(/\s+/g, " ").toLowerCase();

    const reviewRequired = Boolean(
      (row.contact && !master) ||
      (row.audienceContact && !audience) ||
      (master && audience &&
        (
          !masterEmail ||
          masterEmail !== audienceEmail ||
          (masterName && audienceName &&
            masterName !== audienceName)
        )) ||
      (email && (
        (masterCounts.get(email) || 0) > 1 ||
        (audienceCounts.get(email) || 0) > 1 ||
        (
          (masterCounts.get(email) || 0) === 1 &&
          (audienceCounts.get(email) || 0) === 1 &&
          !(master && audience)
        )
      ))
    );

    return {
      _id: String(row._id),
      contactId: row.contact ? String(row.contact) : null,
      audienceContactId:
        row.audienceContact ? String(row.audienceContact) : null,
      name: master?.name || audience?.name || "",
      phoneNumber: master?.phoneNumber || "",
      email,
      masterEmail,
      audienceEmail,
      city: master?.city || "",
      state: master?.state || "",
      reviewRequired,

      // Recorded permissions, not final sending eligibility.

      suppression: {
        whatsapp: suppressedWhatsApp.has(
          String(master?.phoneNumber || "")
        ) || master?.consentStatus === "opted_out",

        email: Boolean(
          (masterEmail && suppressedEmails.has(masterEmail)) ||
          (audienceEmail && suppressedEmails.has(audienceEmail))
        ),

        voice: suppressedVoice.has(
          String(master?.phoneNumber || "")
        ),
      },

      permissions: {
        whatsappOptedIn: Boolean(
          master?.isActive &&
          master?.optedIn &&
          master?.consentStatus === "opted_in"
        ),
        masterEmailOptedIn: Boolean(
          master?.isActive && master?.emailOptedIn
        ),
        audienceEmailOptedIn: Boolean(
          audience?.isActive && audience?.emailOptedIn
        ),
      },

      groups: membershipsByIdentity.get(String(row._id)) || [],
    };
  });

  return {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
