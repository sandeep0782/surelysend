import { Organization } from "../models/Organization.js";
import { ContactGroup } from "../models/ContactGroup.js";
import { listCustomerDirectory } from "./customerDirectoryService.js";
import { listContactGroups } from "./contactGroupService.js";
import {
  listCommunicationSuppressions,
  listCommunicationPreferenceReviews,
} from "./communicationPreferenceDirectoryService.js";

type Options = {
  page: number;
  limit: number;
  search?: string;
  organizationId?: string;
  groupId?: string;
  includeArchived?: boolean;
  includeInactive?: boolean;
  channel?: "email" | "whatsapp" | "voice";
};

type Result = {
  items: any[];
  total: number;
};

type View = "customers" | "groups" | "suppressions" | "reviews";

/**
 * Global read-only pagination, ordered by organization.
 *
 * Reuse the existing organization-scoped services so that
 * identity matching, suppression and membership checks
 * never operate across different organizations.
 */
export async function listGlobalCustomerDirectory(
  view: View,
  options: Options
) {
  let owner: string | undefined;

  if (view === "customers" && options.groupId) {
    const group = await ContactGroup.findOne({
      _id: options.groupId,
      status: "active",
    }).select("organization").lean();

    if (!group) {
      return {
        items: [],
        page: options.page,
        limit: options.limit,
        total: 0,
        totalPages: 1,
      };
    }

    owner = String(group.organization);
  }

  const organizations = await Organization.find({
    status: "active",
    ...(options.organizationId
      ? { _id: options.organizationId }
      : {}),
  }).select("_id name").sort({
    name: 1,
    _id: 1,
  }).lean();

  const available = organizations.filter(org =>
    !owner || String(org._id) === owner
  );

  const limit = Math.max(25, Math.min(options.limit, 100));

  async function load(
    organizationId: string,
    page: number
  ): Promise<Result> {
    const shared = {
      page,
      limit,
      search: options.search,
    };

    switch (view) {
      case "customers":
        return listCustomerDirectory(organizationId, {
          ...shared,
          groupId: options.groupId,
          includeInactive: options.includeInactive,
        });

      case "groups":
        return listContactGroups(organizationId, {
          ...shared,
          includeArchived: options.includeArchived,
        });

      case "suppressions":
        return listCommunicationSuppressions(
          organizationId,
          {
            ...shared,
            channel: options.channel,
          }
        );

      case "reviews":
        return listCommunicationPreferenceReviews(
          organizationId,
          shared
        );
    }
  }

  let skip = (options.page - 1) * limit;
  let total = 0;

  const items: any[] = [];

  // Bounded per-organization reads; do not return every
  // organization's entire contact list to the browser.
  for (const organization of available) {
    const organizationId = String(organization._id);
    const first = await load(organizationId, 1);
    const count = first.total;

    total += count;

    if (skip >= count) {
      skip -= count;
      continue;
    }

    if (items.length >= limit) {
      continue;
    }

    let localOffset = skip;
    let localPage = Math.floor(localOffset / limit) + 1;
    let withinPage = localOffset % limit;

    skip = 0;

    while (
      localOffset < count &&
      items.length < limit
    ) {
      const result = localPage === 1
        ? first
        : await load(organizationId, localPage);

      const wanted = result.items.slice(
        withinPage,
        withinPage + limit - items.length
      );

      if (!wanted.length) break;

      items.push(...wanted.map(row => ({
        ...row,
        organizationId,
        organizationName: organization.name,
      })));

      localOffset += wanted.length;
      withinPage = 0;
      localPage++;
    }
  }

  return {
    items,
    page: options.page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
