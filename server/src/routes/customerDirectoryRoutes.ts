import { tenantRouteAccess } from "../middleware/tenantRouteAccess.js";
import { listGlobalCustomerDirectory } from "../services/globalCustomerDirectoryService.js";

import {
  listCommunicationSuppressions,
  listCommunicationPreferenceReviews,
  manuallySuppressCommunication,
} from "../services/communicationPreferenceDirectoryService.js";

import {
  Router,
  type Request,
  type Response,
} from "express";
import { z } from "zod";

import {
  authenticateUser,
} from "../middleware/authMiddleware.js";

import {
  CustomerIdentityError,
  resolveCustomerIdentity,
} from "../services/customerIdentityService.js";

import {
  listCustomerDirectory,
  synchronizeCustomerDirectory,
} from "../services/customerDirectoryService.js";

import {
  ContactGroupError,
  createContactGroup,
  updateContactGroup,
  setContactGroupStatus,
  listContactGroups,
  listContactGroupMembers,
  addContactGroupMembers,
  removeContactGroupMembers,
  resolveContactGroupCandidates,
} from "../services/contactGroupService.js";

const router = Router();
const scoped = Router({ mergeParams: true });

const idSchema = z.string().regex(/^[a-f0-9]{24}$/i);

const pageSchema = z.coerce.number()
  .int().min(1).max(10000).default(1);

const limitSchema = z.coerce.number()
  .int().min(1).max(100).default(25);

const groupSchema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).default(""),
  color: z.string().regex(/^#[a-f0-9]{6}$/i)
    .default("#008B69"),
}).strict();

const membersSchema = z.object({
  identityIds: z.array(idSchema).min(1).max(500),
}).strict();

router.use(authenticateUser, tenantRouteAccess("directory"));

router.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET" && req.method !== "HEAD" && (
    req.get("Sec-Fetch-Site") === "cross-site" ||
    !req.is("application/json")
  )) {
    res.status(400).json({
      success: false,
      message: "A same-origin JSON request is required.",
    });

    return;
  }

  next();
});

router.use("/admin/:organizationId", scoped);

function organization(req: Request) {
  return idSchema.parse(req.params.organizationId);
}

function actor(req: Request) {
  return idSchema.parse(req.authUser?.id);
}

function groupId(req: Request) {
  return idSchema.parse(req.params.groupId);
}

function handle(
  fn: (req: Request, res: Response) => Promise<unknown>
) {
  return async (req: Request, res: Response) => {
    try {
      const data = await fn(req, res);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          success: false,
          message: "Invalid customer directory request.",
        });

        return;
      }

      if (
        error instanceof CustomerIdentityError ||
        error instanceof ContactGroupError
      ) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });

        return;
      }

      res.status(500).json({
        success: false,
        message: "Unable to complete customer directory operation.",
      });
    }
  };
}

scoped.get("/customers", handle(async req => {
  const query = z.object({
    page: pageSchema,
    limit: limitSchema,
    search: z.string().max(150).optional(),
    groupId: idSchema.optional(),
    includeInactive: z.enum(["true", "false"]).optional(),
  }).parse(req.query);

  return listCustomerDirectory(
    organization(req),
    {
      ...query,
      includeInactive: query.includeInactive === "true",
    }
  );
}));

scoped.post("/customers/sync", handle(async req => {
  const body = z.object({
    source: z.enum(["shared", "audience"]),
    cursor: idSchema.optional(),
    limit: z.number().int().min(1).max(250).default(250),
  }).strict().parse(req.body);

  return synchronizeCustomerDirectory(
    organization(req),
    actor(req),
    body.source,
    body.cursor,
    body.limit
  );
}));

scoped.post("/customers/resolve", handle(async req => {
  const body = z.object({
    source: z.enum(["shared", "audience"]),
    contactId: idSchema,
  }).strict().parse(req.body);

  return resolveCustomerIdentity(
    organization(req),
    body.source,
    body.contactId,
    actor(req)
  );
}));

scoped.get("/groups", handle(async req => {
  const query = z.object({
    page: pageSchema,
    limit: limitSchema,
    search: z.string().max(150).optional(),
    includeArchived: z.enum(["true", "false"]).optional(),
  }).parse(req.query);

  return listContactGroups(
    organization(req),
    {
      ...query,
      includeArchived: query.includeArchived === "true",
    }
  );
}));

scoped.post("/groups", handle(async req => {
  return createContactGroup(
    organization(req),
    actor(req),
    groupSchema.parse(req.body)
  );
}));

scoped.patch("/groups/:groupId", handle(async req => {
  return updateContactGroup(
    organization(req),
    groupId(req),
    actor(req),
    groupSchema.parse(req.body)
  );
}));

scoped.post("/groups/:groupId/archive", handle(async req => {
  return setContactGroupStatus(
    organization(req),
    groupId(req),
    actor(req),
    "archived"
  );
}));

scoped.post("/groups/:groupId/restore", handle(async req => {
  return setContactGroupStatus(
    organization(req),
    groupId(req),
    actor(req),
    "active"
  );
}));

scoped.get("/groups/:groupId/members", handle(async req => {
  const query = z.object({
    page: pageSchema,
    limit: limitSchema,
  }).parse(req.query);

  return listContactGroupMembers(
    organization(req),
    groupId(req),
    query.page,
    query.limit
  );
}));

scoped.post("/groups/:groupId/members", handle(async req => {
  const body = membersSchema.parse(req.body);

  return addContactGroupMembers(
    organization(req),
    groupId(req),
    actor(req),
    body.identityIds
  );
}));

scoped.delete("/groups/:groupId/members", handle(async req => {
  const body = membersSchema.parse(req.body);

  return removeContactGroupMembers(
    organization(req),
    groupId(req),
    actor(req),
    body.identityIds
  );
}));

scoped.post("/groups/resolve", handle(async req => {
  const body = z.object({
    groupIds: z.array(idSchema).min(1).max(100),
  }).strict().parse(req.body);

  return resolveContactGroupCandidates(
    organization(req),
    body.groupIds
  );
}));


// Combined channel-specific suppression directory.
scoped.get("/preferences/suppressions", handle(async req => {
  const query = z.object({
    page: pageSchema,
    limit: limitSchema,
    search: z.string().max(150).optional(),
    channel: z.enum(["email", "whatsapp", "voice"]).optional(),
  }).parse(req.query);

  return listCommunicationSuppressions(
    organization(req),
    query
  );
}));

// Ambiguous unsubscribe requests requiring manual review.
scoped.get("/preferences/reviews", handle(async req => {
  const query = z.object({
    page: pageSchema,
    limit: limitSchema,
    search: z.string().max(150).optional(),
  }).parse(req.query);

  return listCommunicationPreferenceReviews(
    organization(req),
    query
  );
}));

// Administrator-requested opt-out for a single channel.
scoped.post("/preferences/suppress", handle(async req => {
  const body = z.object({
    channel: z.enum(["email", "whatsapp", "voice"]),
    address: z.string().trim().min(1).max(254),
  }).strict().superRefine((value, context) => {
    const valid = value.channel === "email"
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.address)
      : /^\+?[1-9]\d{7,14}$/.test(value.address);

    if (!valid) {
      context.addIssue({
        code: "custom",
        path: ["address"],
        message: "Invalid communication address.",
      });
    }
  }).parse(req.body);

  return manuallySuppressCommunication(
    organization(req),
    body.channel,
    body.address
  );
}));


// All-organization listings for Super Admin only.
// Mutating routes remain organization-scoped.
const globalQuerySchema = z.object({
  page: pageSchema,
  limit: z.coerce.number().int().min(25).max(100).default(25),
  search: z.string().max(150).optional(),
  organizationId: idSchema.optional(),
  groupId: idSchema.optional(),
  includeInactive: z.enum(["true", "false"]).optional(),
  includeArchived: z.enum(["true", "false"]).optional(),
  channel: z.enum(["email", "whatsapp", "voice"]).optional(),
});

for (const [path, view] of [
  ["/global/customers", "customers"],
  ["/global/groups", "groups"],
  ["/global/preferences/suppressions", "suppressions"],
  ["/global/preferences/reviews", "reviews"],
] as const) {
  router.get(path, handle(async req => {
    const query = globalQuerySchema.parse(req.query);

    return listGlobalCustomerDirectory(view, {
      ...query,
      includeInactive: query.includeInactive === "true",
      includeArchived: query.includeArchived === "true",
    });
  }));
}


export default router;
