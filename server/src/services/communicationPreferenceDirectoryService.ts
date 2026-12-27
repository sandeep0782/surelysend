import { Types } from "mongoose";

import { Organization } from "../models/Organization.js";
import WhatsAppSuppression from "../models/WhatsAppSuppression.js";
import { VoiceSuppression } from "../models/VoiceSuppression.js";
import { EmailSuppression } from "../models/EmailCampaignModels.js";
import {
  CommunicationPreferenceEvent,
} from "../models/CommunicationPreferenceEvent.js";

import {
  suppressCommunicationAddress,
} from "./communicationPreferenceService.js";

import type {
  CommunicationChannel,
} from "./communicationOptOutDetectionService.js";

type ListOptions = {
  page: number;
  limit: number;
  search?: string;
};

async function requireOrganization(id: string) {
  const organization = new Types.ObjectId(id);

  if (!await Organization.exists({ _id: organization })) {
    throw new Error("Organization not found.");
  }

  return organization;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listCommunicationSuppressions(
  organizationId: string,
  options: ListOptions & {
    channel?: CommunicationChannel;
  }
) {
  const organization = await requireOrganization(
    organizationId
  );

  const phoneProjection = (channel: string) => ({
    _id: 1,
    channel: { $literal: channel },
    address: "$phoneNumber",
    reason: 1,
    source: 1,
    suppressedAt: "$createdAt",
  });

  const pipeline = [
    {
      $match: { organization },
    },
    {
      $project: {
        _id: 1,
        channel: { $literal: "email" },
        address: "$email",
        reason: 1,
        source: { $literal: "email_suppression" },
        suppressedAt: 1,
      },
    },
    {
      $unionWith: {
        coll: WhatsAppSuppression.collection.name,
        pipeline: [
          { $match: { organization } },
          { $project: phoneProjection("whatsapp") },
        ],
      },
    },
    {
      $unionWith: {
        coll: VoiceSuppression.collection.name,
        pipeline: [
          { $match: { organization } },
          { $project: phoneProjection("voice") },
        ],
      },
    },
    {
      $match: {
        ...(options.channel
          ? { channel: options.channel }
          : {}),
        ...(options.search?.trim()
          ? {
              address: {
                $regex: escapeRegex(options.search.trim()),
                $options: "i",
              },
            }
          : {}),
      },
    },
    {
      $sort: { suppressedAt: -1, _id: -1 },
    },
    {
      $facet: {
        items: [
          { $skip: (options.page - 1) * options.limit },
          { $limit: options.limit },
        ],
        counts: [
          { $count: "total" },
        ],
      },
    },
  ];

  const [result] = await EmailSuppression.aggregate(
    pipeline as any[]
  );

  const total = result?.counts?.[0]?.total ?? 0;

  return {
    items: result?.items || [],
    page: options.page,
    limit: options.limit,
    total,
    totalPages: Math.ceil(total / options.limit),
  };
}

export async function listCommunicationPreferenceReviews(
  organizationId: string,
  options: ListOptions
) {
  const organization = await requireOrganization(
    organizationId
  );

  const filter = {
    organization,
    status: "review",
    ...(options.search?.trim()
      ? {
          address: {
            $regex: escapeRegex(options.search.trim()),
            $options: "i",
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    CommunicationPreferenceEvent.find(filter)
      .select(
        "channel address messageId requestedScope " +
        "reason appliedChannels unresolvedChannels createdAt"
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .lean(),

    CommunicationPreferenceEvent.countDocuments(filter),
  ]);

  return {
    items,
    page: options.page,
    limit: options.limit,
    total,
    totalPages: Math.ceil(total / options.limit),
  };
}

export async function manuallySuppressCommunication(
  organizationId: string,
  channel: CommunicationChannel,
  address: string
) {
  const organization = await requireOrganization(
    organizationId
  );

  await suppressCommunicationAddress(
    organization,
    channel,
    address,
    "manual"
  );

  return { suppressed: true, channel };
}
