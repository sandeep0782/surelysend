import { tenantRouteAccess } from "../middleware/tenantRouteAccess.js";
import { generateMarketingCampaign } from "../services/emailMarketingStrategyService.js";
import { Router, type Request, type Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import {
  authenticateUser,
} from "../middleware/authMiddleware.js";

import { Organization } from "../models/Organization.js";
import { MarketingProductCollection } from "../models/MarketingProductCollection.js";

import {
  EmailSender,
  EmailTemplate,
  EmailAudienceContact,
} from "../models/EmailCampaignModels.js";

import {
  EmailMarketingStrategy,
  EmailMarketingStrategyExecution,
} from "../models/EmailMarketingStrategy.js";

import {
  calculateNextMarketingExecution,
  validateMarketingSchedule,
} from "../services/emailMarketingScheduleService.js";

import {
  requireLiveEmailConfiguration,
} from "../services/emailLiveConfiguration.js";

import {
  EmailCampaignExecutionError,
} from "../services/emailCampaignExecutionService.js";

const router = Router();
const scoped = Router({ mergeParams: true });

const id = z.string().regex(/^[a-f0-9]{24}$/i)
  .transform(value => value.toLowerCase());

const date = z.string().datetime({ offset: true })
  .nullable().default(null);

const inputSchema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).default(""),

  strategyType: z.enum([
    "new_arrivals",
    "bestsellers",
    "promotional",
    "clearance",
    "festive",
    "featured",
    "custom",
  ]).default("custom"),

  collection: id,
  template: id,
  sender: id,

  audienceType: z.enum([
    "selected", "all_consented",
  ]).default("selected"),

  contactIds: z.array(id).max(10000).default([]),

  frequency: z.enum([
    "once", "daily", "weekly", "monthly",
  ]).default("once"),

  timezone: z.string().min(1).max(100)
    .default("Asia/Kolkata"),

  sendTime: z.string()
    .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
    .default("10:00"),

  weekdays: z.array(
    z.number().int().min(0).max(6)
  ).max(7).default([]),

  dayOfMonth: z.number().int()
    .min(1).max(31).default(1),

  startAt: date,
  endAt: date,

  executionMode: z.enum([
    "dry_run", "live",
  ]).default("dry_run"),

  triggerMode: z.enum([
    "manual", "automatic",
  ]).default("manual"),

  dailySendLimit: z.number().int()
    .min(1).max(10000).default(100),

}).strict();

type StrategyInput = z.infer<typeof inputSchema>;

class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

function parse<T>(
  schema: z.ZodType<T>,
  value: unknown
): T {
  const result = schema.safeParse(value);

  if (!result.success) {
    throw new ApiError(400, "Invalid strategy request.");
  }

  return result.data;
}

function org(res: Response): Types.ObjectId {
  return res.locals.strategyOrganization;
}

function actor(req: Request) {
  return new Types.ObjectId(req.authUser!.id);
}

function ok(
  res: Response,
  data: unknown,
  status = 200
) {
  res.status(status).json({
    success: true,
    data,
  });
}

function handle(
  fn: (req: Request, res: Response) => Promise<void>
) {
  return async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (
        error instanceof ApiError ||
        error instanceof EmailCampaignExecutionError
      ) {
        res.status(error.status).json({
          success: false,
          message: error.message,
        });
        return;
      }

      if ((error as {code?: number})?.code === 11000) {
        res.status(409).json({
          success: false,
          message: "A strategy with this name already exists.",
        });
        return;
      }

      res.status(500).json({
        success: false,
        message: "Unable to complete marketing strategy operation.",
      });
    }
  };
}

function pagination(req: Request) {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 25);

  if (
    !Number.isInteger(page) ||
    page < 1 || page > 10000 ||
    !Number.isInteger(limit) ||
    limit < 1 || limit > 100
  ) {
    throw new ApiError(400, "Invalid pagination.");
  }

  return { page, limit, skip: (page - 1) * limit };
}

async function findStrategy(
  req: Request,
  res: Response
) {
  const strategy = await EmailMarketingStrategy.findOne({
    _id: parse(id, req.params.id),
    organization: org(res),
  }).lean();

  if (!strategy) {
    throw new ApiError(404, "Marketing strategy not found.");
  }

  return strategy;
}

async function validateReferences(
  organization: Types.ObjectId,
  data: {
    collection: unknown;
    template: unknown;
    sender: unknown;
    audienceType: string;
    contactIds: unknown[];
  },
  activation = false
) {
  const [collection, template, sender] =
    await Promise.all([
      MarketingProductCollection.findOne({
        _id: data.collection,
        organization,
        status: "active",
      }).select("_id").lean(),

      EmailTemplate.findOne({
        _id: data.template,
        organization,
        isActive: true,
      }).select("designBlocks").lean(),

      EmailSender.findOne({
        _id: data.sender,
        organization,
      }).select("_id").lean(),
    ]);

  if (!collection || !template || !sender) {
    throw new ApiError(
      400,
      "Select an available collection, template and sender."
    );
  }

  const dynamicBlocks = (
    template.designBlocks || []
  ).filter((block: any) =>
    block.type === "dynamic_collection"
  );

  if (
    !dynamicBlocks.length ||
    dynamicBlocks.some((block: any) =>
      String(block.dynamicCollection?.collectionId) !==
      String(data.collection)
    )
  ) {
    throw new ApiError(
      400,
      "The email template must contain dynamic blocks linked to the selected collection."
    );
  }

  if (data.audienceType === "selected") {
    const ids = [...new Set(
      data.contactIds.map(value => String(value))
    )];

    if (ids.length) {
      const count = await EmailAudienceContact.countDocuments({
        organization,
        _id: { $in: ids },
      });

      if (count !== ids.length) {
        throw new ApiError(
          400, "Invalid organization audience contacts."
        );
      }
    }

    if (activation && !ids.length) {
      throw new ApiError(
        400, "Select at least one email contact."
      );
    }
  }

  if (activation) {
    const filter: Record<string, unknown> = {
      organization,
      emailOptedIn: true,
      isActive: true,
    };

    if (data.audienceType === "selected") {
      filter._id = { $in: data.contactIds };
    }

    if (!await EmailAudienceContact.exists(filter)) {
      throw new ApiError(
        400, "No active, consenting audience contacts found."
      );
    }
  }
}

function normalize(data: StrategyInput) {
  return {
    ...data,
    contactIds: data.audienceType === "selected"
      ? [...new Set(data.contactIds)]
      : [],
    weekdays: [...new Set(data.weekdays)]
      .sort((a, b) => a - b),
    startAt: data.startAt ? new Date(data.startAt) : null,
    endAt: data.endAt ? new Date(data.endAt) : null,
  };
}

function checkSchedule(
  data: Parameters<typeof validateMarketingSchedule>[0]
) {
  try {
    validateMarketingSchedule(data);
  } catch (error) {
    throw new ApiError(
      400,
      error instanceof Error
        ? error.message : "Invalid schedule."
    );
  }
}

router.use(authenticateUser, tenantRouteAccess("automation"));

router.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET" && (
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

scoped.use(async (req, res, next) => {
  try {
    const organizationId = parse(
      id, req.params.organizationId
    );

    if (!await Organization.exists({
      _id: organizationId,
      status: "active",
    })) {
      throw new ApiError(
        404, "Active organization not found."
      );
    }

    res.locals.strategyOrganization =
      new Types.ObjectId(organizationId);

    next();
  } catch (error) {
    res.status(
      error instanceof ApiError ? error.status : 500
    ).json({
      success: false,
      message: error instanceof ApiError
        ? error.message
        : "Unable to verify organization.",
    });
  }
});

// List organization strategies.
scoped.get("/", handle(async (req, res) => {
  const {page, limit, skip} = pagination(req);

  const filter: Record<string, unknown> = {
    organization: org(res),
  };

  if (req.query.includeArchived !== "true") {
    filter.status = { $ne: "archived" };
  }

  const [items, total] = await Promise.all([
    EmailMarketingStrategy.find(filter)
      .sort({createdAt: -1, _id: -1})
      .skip(skip).limit(limit).lean(),

    EmailMarketingStrategy.countDocuments(filter),
  ]);

  ok(res, {
    items, total, page, limit,
    totalPages: Math.ceil(total / limit),
  });
}));

// Configuration options.
scoped.get("/options", handle(async (_req, res) => {
  const organization = org(res);

  const [collections, templates, senders, consentedCount] =
    await Promise.all([
      MarketingProductCollection.find({
        organization,
        status: "active",
      }).select("name collectionType")
        .sort({name: 1}).limit(1000).lean(),

      EmailTemplate.find({
        organization,
        isActive: true,
      }).select("name subject designBlocks")
        .sort({name: 1}).limit(1000).lean(),

      EmailSender.find({
        organization,
      }).select(
        "name fromEmail enabled verificationStatus"
      ).sort({name: 1}).limit(100).lean(),

      EmailAudienceContact.countDocuments({
        organization,
        isActive: true,
        emailOptedIn: true,
      }),
    ]);

  ok(res, {
    collections,
    templates: templates.map(template => ({
      _id: template._id,
      name: template.name,
      subject: template.subject,
      collectionIds: [...new Set(
        (template.designBlocks || [])
          .filter((block: any) =>
            block.type === "dynamic_collection"
          )
          .map((block: any) =>
            String(block.dynamicCollection?.collectionId || "")
          )
          .filter(Boolean)
      )],
    })),
    senders,
    consentedCount,
  });
}));

// Paginated consenting audience selection.
scoped.get("/audience", handle(async (req, res) => {
  const {page, limit, skip} = pagination(req);

  const filter: Record<string, unknown> = {
    organization: org(res),
    isActive: true,
    emailOptedIn: true,
  };

  if (typeof req.query.search === "string") {
    const search = req.query.search.trim().slice(0, 100);

    if (search) {
      const escaped = search.replace(
        /[.*+?^${}()|[\]\\]/g, "\\$&"
      );

      filter.$or = [
        {email: {$regex: escaped, $options: "i"}},
        {name: {$regex: escaped, $options: "i"}},
      ];
    }
  }

  const [items, total] = await Promise.all([
    EmailAudienceContact.find(filter)
      .select("name email emailOptedIn")
      .sort({email: 1, _id: 1})
      .skip(skip).limit(limit).lean(),

    EmailAudienceContact.countDocuments(filter),
  ]);

  ok(res, {
    items, total, page, limit,
    totalPages: Math.ceil(total / limit),
  });
}));

// Preview future schedule dates.
scoped.post("/preview-schedule", handle(async (req, res) => {
  const data = normalize(parse(inputSchema, req.body));

  checkSchedule(data);

  const dates: Date[] = [];
  let after = new Date();

  for (let i = 0; i < 10; i++) {
    const next = calculateNextMarketingExecution(
      data, after
    );

    if (!next) break;

    dates.push(next);
    after = next;
  }

  ok(res, {dates, timezone: data.timezone});
}));

// Create a draft strategy.
scoped.post("/", handle(async (req, res) => {
  const data = normalize(parse(inputSchema, req.body));

  checkSchedule(data);
  await validateReferences(org(res), data);

  if (await EmailMarketingStrategy.countDocuments({
    organization: org(res),
  }) >= 1000) {
    throw new ApiError(
      400, "Organization strategy limit reached."
    );
  }

  const strategy = await EmailMarketingStrategy.create({
    ...data,
    organization: org(res),
    createdBy: actor(req),
    status: "draft",
    nextExecutionAt: null,
  });

  ok(res, strategy, 201);
}));

scoped.get("/:id", handle(async (req, res) => {
  ok(res, await findStrategy(req, res));
}));

// Edit only draft or paused strategies.
scoped.patch("/:id", handle(async (req, res) => {
  const current = await findStrategy(req, res);

  if (!["draft", "paused"].includes(current.status)) {
    throw new ApiError(
      409, "Pause the strategy before editing."
    );
  }

  const data = normalize(parse(inputSchema, req.body));

  checkSchedule(data);
  await validateReferences(org(res), data);

  const strategy =
    await EmailMarketingStrategy.findOneAndUpdate({
      _id: current._id,
      organization: org(res),
      status: current.status,
      updatedAt: current.updatedAt,
    }, {
      $set: {
        ...data,
        updatedBy: actor(req),
        nextExecutionAt: null,
        lastError: "",
      },
    }, {
      new: true,
      runValidators: true,
    }).lean();

  if (!strategy) {
    throw new ApiError(
      409, "Strategy changed. Refresh and try again."
    );
  }

  ok(res, strategy);
}));

// Activate with explicit live-mode confirmation.
scoped.post("/:id/activate", handle(async (req, res) => {
  const confirmation = parse(z.object({
    confirmLive: z.boolean().default(false),
  }).strict(), req.body);

  const current = await findStrategy(req, res);

  if (!["draft", "paused"].includes(current.status)) {
    throw new ApiError(
      409, "Only draft or paused strategies can be activated."
    );
  }

  await validateReferences(org(res), current, true);

  if (current.executionMode === "live") {
    if (!confirmation.confirmLive) {
      throw new ApiError(
        400, "Explicit live email confirmation is required."
      );
    }

    await requireLiveEmailConfiguration(
      org(res), current.sender
    );
  }

  const schedule = {
    ...current,
    frequency: current.frequency as
      "once" | "daily" | "weekly" | "monthly",
  };

  checkSchedule(schedule);

  const nextExecutionAt =
    current.triggerMode === "automatic"
      ? calculateNextMarketingExecution(schedule)
      : null;

  if (
    current.triggerMode === "automatic" &&
    !nextExecutionAt
  ) {
    throw new ApiError(
      400, "No future execution date is available."
    );
  }

  const strategy =
    await EmailMarketingStrategy.findOneAndUpdate({
      _id: current._id,
      organization: org(res),
      status: current.status,
      updatedAt: current.updatedAt,
    }, {
      $set: {
        status: "active",
        nextExecutionAt,
        lastError: "",
        updatedBy: actor(req),
      },
    }, {new: true}).lean();

  if (!strategy) {
    throw new ApiError(
      409, "Strategy changed. Refresh and try again."
    );
  }

  ok(res, strategy);
}));

// Pause future strategy executions.
scoped.post("/:id/pause", handle(async (req, res) => {
  const current = await findStrategy(req, res);

  if (current.status !== "active") {
    throw new ApiError(409, "Strategy is not active.");
  }

  const strategy =
    await EmailMarketingStrategy.findOneAndUpdate({
      _id: current._id,
      organization: org(res),
      status: "active",
      updatedAt: current.updatedAt,
    }, {
      $set: {
        status: "paused",
        nextExecutionAt: null,
        updatedBy: actor(req),
      },
    }, {new: true}).lean();

  if (!strategy) {
    throw new ApiError(
      409, "Strategy changed. Refresh and try again."
    );
  }

  ok(res, strategy);
}));

// Archive without deleting historical campaigns.
scoped.post("/:id/archive", handle(async (req, res) => {
  const current = await findStrategy(req, res);

  if (!["draft", "paused"].includes(current.status)) {
    throw new ApiError(
      409, "Pause the strategy before archiving."
    );
  }

  const strategy =
    await EmailMarketingStrategy.findOneAndUpdate({
      _id: current._id,
      organization: org(res),
      status: current.status,
      updatedAt: current.updatedAt,
    }, {
      $set: {
        status: "archived",
        nextExecutionAt: null,
        updatedBy: actor(req),
      },
    }, {new: true}).lean();

  if (!strategy) {
    throw new ApiError(
      409, "Strategy changed. Refresh and try again."
    );
  }

  ok(res, strategy);
}));

// Preserve strategy execution history.
scoped.get("/:id/executions", handle(async (req, res) => {
  const strategy = await findStrategy(req, res);
  const {page, limit, skip} = pagination(req);

  const filter = {
    organization: org(res),
    strategy: strategy._id,
  };

  const [items, total] = await Promise.all([
    EmailMarketingStrategyExecution.find(filter)
      .sort({createdAt: -1, _id: -1})
      .skip(skip).limit(limit).lean(),

    EmailMarketingStrategyExecution.countDocuments(filter),
  ]);

  ok(res, {
    items, total, page, limit,
    totalPages: Math.ceil(total / limit),
  });
}));

// Generate a campaign immediately using the existing workers.
scoped.post("/:id/run", handle(async (req, res) => {
  const data = parse(z.object({
    requestId: z.string().uuid(),
    confirmLive: z.boolean().default(false),
  }).strict(), req.body);

  const execution = await generateMarketingCampaign(
    org(res),
    new Types.ObjectId(parse(id, req.params.id)),
    actor(req),
    "manual",
    data.requestId,
    undefined,
    data.confirmLive
  );

  ok(res, execution, 201);
}));

export default router;
