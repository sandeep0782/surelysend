import emailEngagementScoped from "./emailEngagementScoped.js";
import { tenantRouteAccess } from "../middleware/tenantRouteAccess.js";
import {
  resolveContactGroupCandidates,
  ContactGroupError,
} from "../services/contactGroupService.js";

import { isMasterSampleImage } from "../data/emailTemplatePresetsV2.js";
import {
  listEmailTemplateLibrary,
} from "../services/emailTemplateLibraryService.js";
import {
  EmailTemplateLibrary,
} from "../models/EmailTemplateLibrary.js";

import { validateDynamicCollections } from "../services/emailCatalogRenderService.js";

import {
  validateEmailCatalogProducts,
} from "../services/emailCatalogValidationService.js";

import {
  queueLiveEmailCampaign,
} from "../services/emailLiveCampaignService.js";

import {
  globalEmailLiveAvailable,
  requireLiveEmailConfiguration,
} from "../services/emailLiveConfiguration.js";

import {
  OrganizationEmailSettings,
} from "../models/OrganizationEmailSettings.js";

import {
  suppressEmailAddress,
} from "../services/emailUnsubscribeService.js";

import { randomUUID } from "node:crypto";
import multer from "multer";
import {
  listEmailMedia,
  saveEmailMedia,
} from "../services/emailMediaService.js";

import {
  runDryEmailCampaign,
  EmailCampaignExecutionError,
} from "../services/emailCampaignExecutionService.js";

import {
  Router,
  type Request,
  type Response,
} from "express";
import mongoose, { Types } from "mongoose";
import { z } from "zod";

import {
  authenticateUser,
} from "../middleware/authMiddleware.js";

import { Organization } from "../models/Organization.js";
import Contact from "../models/Contact.js";

import {
  EmailCampaign,
  EmailCampaignRecipient,
  EmailCampaignRun,
  EmailCampaignRunRecipient,
  EmailAudienceContact,
  EmailSender,
  EmailTemplate,
  EmailSuppression,
} from "../models/EmailCampaignModels.js";

const router = Router();
const scoped = Router({ mergeParams: true });
const PAGE_SIZE = 25;

const editableStatuses = [
  "draft", "completed", "failed", "cancelled",
];

const idSchema = z.string().regex(/^[a-f0-9]{24}$/i);
const emailSchema = z.string().trim().toLowerCase().email().max(254);

const campaignSchema = z.object({
  executionMode: z.enum(["dry_run", "live"]).optional(),
  sender: idSchema.nullable().optional(),
  template: idSchema.nullable().optional(),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).default(""),
  subject: z.string().trim().min(1).max(250).regex(/^[^\r\n]+$/),
  html: z.string().min(1).max(250000),
  text: z.string().max(50000).default(""),
  dailySendLimit: z.number().int().min(1).max(10000).default(100),
}).strict();

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 5)
      .map(issue => {
        const field = issue.path.map(String).join(".") || "Request";
        return field + ": " + issue.message;
      })
      .join("; ");

    throw new ApiError(
      400,
      "Invalid request data. " + details
    );
  }
  return result.data;
}

function organization(res: Response) {
  return res.locals.emailOrganization as Types.ObjectId;
}

function actor(req: Request) {
  return new Types.ObjectId(req.authUser!.id);
}

function pageNumber(req: Request) {
  const page = req.query.page ?? "1";
  if (typeof page !== "string" || !/^[1-9]\d{0,3}$/.test(page)) {
    throw new ApiError(400, "Invalid page number.");
  }
  return Number(page);
}

function handle(
  fn: (req: Request, res: Response) => Promise<void>
) {
  return async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (error instanceof ApiError || error instanceof EmailCampaignExecutionError) {
        res.status(error.status).json({
          success: false,
          message: error.message,
        });
        return;
      }

      res.status(500).json({
        success: false,
        message: "Unable to complete email campaign operation.",
      });
    }
  };
}

function campaignId(req: Request) {
  return new Types.ObjectId(parse(idSchema, req.params.id));
}

router.use(authenticateUser, tenantRouteAccess("email"));

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.use((req, res, next) => {
  if (req.method !== "GET" && (
    req.get("Sec-Fetch-Site") === "cross-site" ||
    (!req.is("application/json") &&
      !(req.method === "POST" &&
        /^\/admin\/[a-f0-9]{24}\/media\/?$/i.test(req.path) &&
        req.is("multipart/form-data")))
  )) {
    res.status(400).json({
      success: false,
      message: "A same-origin JSON request is required.",
    });
    return;
  }
  next();
});


router.get("/admin/campaigns", handle(async (req, res) => {
  const page = pageNumber(req);

  const organizations = await Organization.find({
    status: "active",
  }).select("_id name").lean();

  const organizationNames = new Map(
    organizations.map(item => [
      String(item._id),
      item.name,
    ])
  );

  const filter = {
    organization: {
      $in: organizations.map(item => item._id),
    },
  };

  const [rows, total] = await Promise.all([
    EmailCampaign.find(filter)
      .select("-html -text")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),

    EmailCampaign.countDocuments(filter),
  ]);

  const counts = rows.length
    ? await EmailCampaignRecipient.aggregate([
        {
          $match: {
            $or: rows.map((row: any) => ({
              organization: row.organization,
              campaign: row._id,
            })),
          },
        },
        {
          $group: {
            _id: {
              organization: "$organization",
              campaign: "$campaign",
            },
            count: { $sum: 1 },
          },
        },
      ])
    : [];

  const countMap = new Map(
    counts.map((row: any) => [
      String(row._id.organization) + ":" +
      String(row._id.campaign),
      row.count,
    ])
  );

  res.json({
    success: true,
    data: {
      campaigns: rows.map((row: any) => ({
        ...row,
        organizationId: String(row.organization),
        organizationName:
          organizationNames.get(String(row.organization)) || "",
        totalRecipients:
          countMap.get(
            String(row.organization) + ":" + String(row._id)
          ) || 0,
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
    },
  });
}));


// Centralized master template library management.
// Protected by the existing Super Admin middleware.

router.get("/admin/template-library", handle(async (_req, res) => {
  const templates = await listEmailTemplateLibrary(true);

  res.json({
    success: true,
    data: { templates },
  });
}));

router.patch(
  "/admin/template-library/:id/status",
  handle(async (req, res) => {
    const id = parse(idSchema, req.params.id);

    const input = parse(
      z.object({
        isActive: z.boolean(),
      }).strict(),
      req.body
    );

    const template = await EmailTemplateLibrary.findByIdAndUpdate(
      id,
      { $set: { isActive: input.isActive } },
      { returnDocument: "after", runValidators: true }
    ).lean();

    if (!template) {
      throw new ApiError(404, "Library template not found.");
    }

    res.json({
      success: true,
      data: template,
    });
  })
);

router.post(
  "/admin/template-library/:id/duplicate",
  handle(async (req, res) => {
    const id = parse(idSchema, req.params.id);

    const source = await EmailTemplateLibrary.findById(id).lean();

    if (!source) {
      throw new ApiError(404, "Library template not found.");
    }

    const template = await EmailTemplateLibrary.create({
      key: "custom-" + randomUUID(),
      name: String(source.name).slice(0, 140) + " Copy",
      category: source.category,
      subject: source.subject,
      description: source.description,
      templateType: source.templateType,
      layout: source.layout,
      accentColor: source.accentColor,
      designBlocks: source.designBlocks,
      isActive: false,
      isSystemTemplate: false,
    });

    res.status(201).json({
      success: true,
      data: template,
    });
  })
);



scoped.use(async (req, res, next) => {
  try {
    const id = parse(idSchema, req.params.organizationId);

    if (!await Organization.exists({ _id: id, status: "active" })) {
      throw new ApiError(404, "Active organization not found.");
    }

    res.locals.emailOrganization = new Types.ObjectId(id);
    next();
  } catch (error) {
    res.status(error instanceof ApiError ? error.status : 500).json({
      success: false,
      message: error instanceof ApiError
        ? error.message
        : "Unable to verify organization.",
    });
  }
});

scoped.use(emailEngagementScoped);

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 2,
  },
}).single("image");

scoped.get("/media", handle(async (_req, res) => {
  const images = await listEmailMedia(
    String(organization(res))
  );

  res.json({ success: true, data: images });
}));

scoped.post("/media", (req, res) => {
  mediaUpload(req, res, async error => {
    if (error || !req.file) {
      res.status(400).json({
        success: false,
        message: "Select one JPEG or PNG image under 5 MB.",
      });
      return;
    }

    try {
      const image = await saveEmailMedia(
        String(organization(res)),
        req.file.buffer
      );

      res.status(201).json({
        success: true,
        data: image,
      });
    } catch (err) {
      res.status(400).json({
        success: false,
        message: err instanceof Error
          ? err.message
          : "Image upload failed.",
      });
    }
  });
});

// Campaign listing.
scoped.get("/campaigns", handle(async (req, res) => {
  const org = organization(res);
  const page = pageNumber(req);

  const [rows, total] = await Promise.all([
    EmailCampaign.find({ organization: org })
      .select("-html -text")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    EmailCampaign.countDocuments({ organization: org }),
  ]);

  const counts = await EmailCampaignRecipient.aggregate([
    {
      $match: {
        organization: org,
        campaign: { $in: rows.map((row: any) => row._id) },
      },
    },
    { $group: { _id: "$campaign", count: { $sum: 1 } } },
  ]);

  const map = new Map(
    counts.map((row: any) => [String(row._id), row.count])
  );

  res.json({
    success: true,
    data: {
      campaigns: rows.map((row: any) => ({
        ...row,
        totalRecipients: map.get(String(row._id)) || 0,
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
      liveSendingEnabled: Boolean(
        globalEmailLiveAvailable() &&
        await OrganizationEmailSettings.exists({
          organization: org,
          liveSendingEnabled: true,
          connectionStatus: "verified",
        })
      ),
    },
  });
}));

async function validateCampaignReferences(
  org: Types.ObjectId,
  input: { sender?: string | null; template?: string | null }
) {
  if (input.sender && !await EmailSender.exists({
    _id: input.sender,
    organization: org,
  })) {
    throw new ApiError(400, "Selected sender is unavailable.");
  }

  if (input.template && !await EmailTemplate.exists({
    _id: input.template,
    organization: org,
  })) {
    throw new ApiError(400, "Selected template is unavailable.");
  }
}

// Create a draft campaign.
scoped.post("/campaigns", handle(async (req, res) => {
  const data = parse(campaignSchema, req.body);
  await validateCampaignReferences(organization(res), data);

  const campaign = await EmailCampaign.create({
    ...data,
    organization: organization(res),
    createdBy: actor(req),
    executionMode: data.executionMode || "dry_run",
    status: "draft",
  });

  res.status(201).json({ success: true, data: campaign });
}));

// Campaign details.
scoped.get("/campaigns/:id", handle(async (req, res) => {
  const campaign = await EmailCampaign.findOne({
    _id: campaignId(req),
    organization: organization(res),
  }).lean();

  if (!campaign) throw new ApiError(404, "Campaign not found.");

  res.json({ success: true, data: campaign });
}));

// Edit campaigns without overwriting prior execution history.
scoped.patch("/campaigns/:id", handle(async (req, res) => {
  const data = parse(campaignSchema.partial(), req.body);
  await validateCampaignReferences(organization(res), data);

  if (!Object.keys(data).length) {
    throw new ApiError(400, "No changes supplied.");
  }

  const campaign = await EmailCampaign.findOneAndUpdate(
    {
      _id: campaignId(req),
      organization: organization(res),
      status: { $in: editableStatuses },
    },
    { $set: { ...data, updatedBy: actor(req) } },
    { returnDocument: "after", runValidators: true }
  );

  if (!campaign) {
    throw new ApiError(409, "Campaign is unavailable for editing.");
  }

  res.json({ success: true, data: campaign });
}));

// Find eligible shared contacts or standalone email contacts.
scoped.get("/contacts", handle(async (req, res) => {
  const org = organization(res);
  const page = pageNumber(req);

  const source = parse(
    z.enum(["shared", "audience"]),
    req.query.source ?? "shared"
  );

  const search = parse(
    z.string().trim().max(150),
    req.query.search ?? ""
  );

  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const model = source === "shared"
    ? Contact
    : EmailAudienceContact;

  const result = await model.aggregate([
    {
      $match: {
        organization: org,
        emailOptedIn: true,
        isActive: true,
        email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        ...(source === "shared"
          ? { consentStatus: { $ne: "opted_out" } }
          : {}),
        ...(search ? {
          $or: [
            { name: { $regex: escaped, $options: "i" } },
            { email: { $regex: escaped, $options: "i" } },
          ],
        } : {}),
      },
    },
    {
      $lookup: {
        from: EmailSuppression.collection.name,
        let: { address: "$email" },
        pipeline: [{
          $match: {
            organization: org,
            $expr: { $eq: ["$email", "$$address"] },
          },
        }],
        as: "suppression",
      },
    },
    { $match: { "suppression.0": { $exists: false } } },
    {
      $facet: {
        contacts: [
          { $sort: { name: 1, _id: 1 } },
          { $skip: (page - 1) * PAGE_SIZE },
          { $limit: PAGE_SIZE },
          { $project: { name: 1, email: 1 } },
        ],
        count: [{ $count: "total" }],
      },
    },
  ]);

  res.json({
    success: true,
    data: {
      contacts: result[0]?.contacts || [],
      total: result[0]?.count?.[0]?.total || 0,
      page,
      pageSize: PAGE_SIZE,
    },
  });
}));

// Import email-only contacts with documented permission.
scoped.post("/audience/import", handle(async (req, res) => {
  const org = organization(res);

  const data = parse(z.object({
    confirmedEmailPermission: z.literal(true),
    consentSource: z.string().trim().min(1).max(250),
    contacts: z.array(z.object({
      email: emailSchema,
      name: z.string().trim().max(150).default(""),
    }).strict()).min(1).max(1000),
  }).strict(), req.body);

  const unique = [...new Map(
    data.contacts.map(item => [item.email, item])
  ).values()];

  const suppressed = await EmailSuppression.find({
    organization: org,
    email: { $in: unique.map(item => item.email) },
  }).select("email").lean();

  const blocked = new Set(suppressed.map((item: any) => item.email));
  const allowed = unique.filter(item => !blocked.has(item.email));

  let imported = 0;

  if (allowed.length) {
    const result = await EmailAudienceContact.bulkWrite(
      allowed.map(item => ({
        updateOne: {
          filter: { organization: org, email: item.email },
          update: {
            $setOnInsert: {
              ...item,
              organization: org,
              emailOptedIn: true,
              optedInAt: new Date(),
              consentSource: data.consentSource,
              isActive: true,
              createdBy: actor(req),
            },
          },
          upsert: true,
        },
      }))
    );

    imported = result.upsertedCount;
  }

  const eligible = await EmailAudienceContact.find({
    organization: org,
    email: { $in: allowed.map(item => item.email) },
    emailOptedIn: true,
    isActive: true,
  }).select("_id").lean();

  res.json({
    success: true,
    data: {
      imported,
      existing: allowed.length - imported,
      suppressed: unique.length - allowed.length,
      ineligible: allowed.length - eligible.length,
      contactIds: eligible.map(item => String(item._id)),
    },
  });
}));


// Add all eligible contacts or members of selected contact groups.
// This endpoint only adds recipients; it does not send email.
scoped.post(
  "/campaigns/:id/recipients/audience-selection",
  handle(async (req, res) => {
    const org = organization(res);
    const id = campaignId(req);

    const data = parse(z.object({
      selection: z.enum(["all", "groups"]),
      groupIds: z.array(idSchema).max(100).optional(),
    }).strict().superRefine((value, context) => {
      if (
        value.selection === "groups" &&
        !value.groupIds?.length
      ) {
        context.addIssue({
          code: "custom",
          path: ["groupIds"],
          message: "Select at least one contact group.",
        });
      }
    }), req.body);

    let masterIds: mongoose.Types.ObjectId[] | undefined;
    let audienceIds: mongoose.Types.ObjectId[] | undefined;

    if (data.selection === "groups") {
      try {
        const selection = await resolveContactGroupCandidates(
          String(org),
          data.groupIds!
        );

        masterIds = [...new Set(
          selection.customers
            .map(customer => customer.contactId)
            .filter(Boolean)
            .map(String)
        )].map(value => new mongoose.Types.ObjectId(value));

        audienceIds = [...new Set(
          selection.customers
            .map(customer => customer.audienceContactId)
            .filter(Boolean)
            .map(String)
        )].map(value => new mongoose.Types.ObjectId(value));

      } catch (error) {
        if (error instanceof ContactGroupError) {
          throw new ApiError(
            error.statusCode,
            error.message
          );
        }

        throw error;
      }
    }

    const result = await mongoose.connection.transaction(
      async session => {
        const campaign = await EmailCampaign.findOneAndUpdate(
          {
            _id: id,
            organization: org,
            status: { $in: editableStatuses },
          },
          {
            $set: { updatedBy: actor(req) },
          },
          {
            session,
            returnDocument: "after",
          }
        );

        if (!campaign) {
          throw new ApiError(
            409,
            "Campaign is unavailable for editing."
          );
        }

        function eligibilityPipeline(
          source: "shared" | "audience",
          ids?: mongoose.Types.ObjectId[]
        ): mongoose.PipelineStage[] {
          return [
            {
              $match: {
                organization: org,
                isActive: true,
                emailOptedIn: true,
                email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                ...(ids ? { _id: { $in: ids } } : {}),
                ...(source === "shared"
                  ? {
                      consentStatus: {
                        $ne: "opted_out",
                      },
                    }
                  : {}),
              },
            },
            {
              $project: {
                name: 1,
                email: {
                  $toLower: {
                    $trim: { input: "$email" },
                  },
                },
              },
            },
            {
              $lookup: {
                from: EmailSuppression.collection.name,
                let: { address: "$email" },
                pipeline: [{
                  $match: {
                    organization: org,
                    $expr: {
                      $eq: ["$email", "$$address"],
                    },
                  },
                }],
                as: "suppression",
              },
            },
            {
              $match: {
                "suppression.0": { $exists: false },
              },
            },
            { $sort: { _id: 1 } },
            {
              $group: {
                _id: "$email",
                contactId: { $first: "$_id" },
                name: { $first: "$name" },
              },
            },
            { $limit: 10001 },
          ];
        }

        // Sequential reads on the same transaction session.
        const shared = await Contact.aggregate(
          eligibilityPipeline("shared", masterIds)
        ).session(session);

        const audience = await EmailAudienceContact.aggregate(
          eligibilityPipeline("audience", audienceIds)
        ).session(session);

        const selected = new Map<string, {
          email: string;
          name: string;
          contact: mongoose.Types.ObjectId | null;
          audienceContact: mongoose.Types.ObjectId | null;
        }>();

        for (const row of shared) {
          const email = String(row._id);

          selected.set(email, {
            email,
            name: row.name || "",
            contact: row.contactId,
            audienceContact: null,
          });
        }

        for (const row of audience) {
          const email = String(row._id);

          if (!selected.has(email)) {
            selected.set(email, {
              email,
              name: row.name || "",
              contact: null,
              audienceContact: row.contactId,
            });
          }
        }

        if (selected.size > 10000) {
          throw new ApiError(
            400,
            "Maximum 10000 recipients per campaign. Select smaller contact groups."
          );
        }

        const filter = {
          organization: org,
          campaign: id,
        };

        const current = await EmailCampaignRecipient
          .countDocuments(filter).session(session);

        const existing = await EmailCampaignRecipient
          .countDocuments({
            ...filter,
            email: { $in: [...selected.keys()] },
          }).session(session);

        if (current + selected.size - existing > 10000) {
          throw new ApiError(
            400,
            "Maximum 10000 campaign recipients."
          );
        }

        let added = 0;

        if (selected.size) {
          const write = await EmailCampaignRecipient.bulkWrite(
            [...selected.values()].map(recipient => ({
              updateOne: {
                filter: {
                  ...filter,
                  email: recipient.email,
                },
                update: {
                  $setOnInsert: {
                    ...filter,
                    ...recipient,
                    addedBy: actor(req),
                  },
                },
                upsert: true,
              },
            })),
            { session }
          );

          added = write.upsertedCount;
        }

        return {
          eligible: selected.size,
          added,
          alreadyPresent: existing,
          totalRecipients: current + added,
        };
      }
    );

    res.json({
      success: true,
      data: result,
    });
  })
);

// Current campaign recipients.
scoped.get("/campaigns/:id/recipients", handle(async (req, res) => {
  const filter = {
    organization: organization(res),
    campaign: campaignId(req),
  };

  const page = pageNumber(req);

  const [recipients, total] = await Promise.all([
    EmailCampaignRecipient.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    EmailCampaignRecipient.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { recipients, total, page, pageSize: PAGE_SIZE },
  });
}));

// Add eligible contacts atomically.
scoped.post("/campaigns/:id/recipients", handle(async (req, res) => {
  const org = organization(res);
  const id = campaignId(req);

  const data = parse(z.object({
    source: z.enum(["shared", "audience"]),
    contactIds: z.array(idSchema).min(1).max(1000),
  }).strict(), req.body);

  const ids = [...new Set(data.contactIds.map(id => id.toLowerCase()))];

  const result = await mongoose.connection.transaction(async session => {
    const campaign = await EmailCampaign.findOneAndUpdate(
      {
        _id: id,
        organization: org,
        status: { $in: editableStatuses },
      },
      { $set: { updatedBy: actor(req) } },
      { session, returnDocument: "after" }
    );

    if (!campaign) {
      throw new ApiError(409, "Campaign is unavailable for editing.");
    }

    const model: mongoose.Model<any> = data.source === "shared"
      ? Contact
      : EmailAudienceContact;

    const contacts = await model.find({
      _id: { $in: ids },
      organization: org,
      isActive: true,
      emailOptedIn: true,
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      ...(data.source === "shared"
        ? { consentStatus: { $ne: "opted_out" } }
        : {}),
    }).select("_id email name").session(session).lean();

    if (contacts.length !== ids.length) {
      throw new ApiError(400, "One or more contacts lack email permission.");
    }

    const deduplicated = new Map<string, any>();

    for (const contact of contacts) {
      deduplicated.set(contact.email.toLowerCase(), contact);
    }

    const emails = [...deduplicated.keys()];

    if (await EmailSuppression.exists({
      organization: org,
      email: { $in: emails },
    }).session(session)) {
      throw new ApiError(400, "One or more recipients are suppressed.");
    }

    const filter = { organization: org, campaign: id };

    const current = await EmailCampaignRecipient
      .countDocuments(filter).session(session);

    const existing = await EmailCampaignRecipient.countDocuments({
      ...filter,
      email: { $in: emails },
    }).session(session);

    if (current + emails.length - existing > 10000) {
      throw new ApiError(400, "Maximum 10000 campaign recipients.");
    }

    const write = await EmailCampaignRecipient.bulkWrite(
      [...deduplicated.entries()].map(([email, contact]) => ({
        updateOne: {
          filter: { ...filter, email },
          update: {
            $setOnInsert: {
              ...filter,
              email,
              name: contact.name || "",
              contact: data.source === "shared" ? contact._id : null,
              audienceContact: data.source === "audience" ? contact._id : null,
              addedBy: actor(req),
            },
          },
          upsert: true,
        },
      })),
      { session }
    );

    return { added: write.upsertedCount };
  });

  res.json({ success: true, data: result });
}));

// Remove current membership without deleting historical executions.
scoped.delete(
  "/campaigns/:id/recipients/:recipientId",
  handle(async (req, res) => {
    const org = organization(res);
    const id = campaignId(req);
    const recipientId = parse(idSchema, req.params.recipientId);

    await mongoose.connection.transaction(async session => {
      const campaign = await EmailCampaign.findOneAndUpdate(
        {
          _id: id,
          organization: org,
          status: { $in: editableStatuses },
        },
        { $set: { updatedBy: actor(req) } },
        { session, returnDocument: "after" }
      );

      if (!campaign) {
        throw new ApiError(409, "Campaign is unavailable for editing.");
      }

      const deleted = await EmailCampaignRecipient.deleteOne({
        _id: recipientId,
        organization: org,
        campaign: id,
      }).session(session);

      if (!deleted.deletedCount) {
        throw new ApiError(404, "Recipient not found.");
      }
    });

    res.json({ success: true });
  })
);


// Explicit dry-run execution.
scoped.post("/campaigns/:id/trigger", handle(async (req, res) => {
  const data = parse(z.object({
    confirmed: z.literal(true),
    mode: z.enum(["dry_run", "live"]),
    requestId: z.string().uuid(),
  }).strict(), req.body);

  const org = organization(res);
  const id = campaignId(req);
  const userId = actor(req);

  const result = data.mode === "live"
    ? await queueLiveEmailCampaign(org, id, userId, data.requestId)
    : await runDryEmailCampaign(org, id, userId, data.requestId);

  res.json({
    success: true,
    data: result,
    message: data.mode === "live"
      ? "Live campaign queued."
      : "Dry run completed. No emails were sent.",
  });
}));

// Previous execution history.
scoped.get("/campaigns/:id/runs", handle(async (req, res) => {
  const org = organization(res);
  const id = campaignId(req);
  const page = pageNumber(req);

  const filter = {
    organization: org,
    campaign: id,
  };

  const [runs, total] = await Promise.all([
    EmailCampaignRun.find(filter)
      .select("-html -text")
      .sort({ runNumber: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    EmailCampaignRun.countDocuments(filter),
  ]);

  const counts = await EmailCampaignRunRecipient.aggregate([
    { $match: { organization: org, campaign: id, run: { $in: runs.map(run => run._id) } } },
    { $group: { _id: "$run",
      repliedCount: { $sum: { $cond: [{ $ne: [{ $ifNull: ["$repliedAt", null] }, null] }, 1, 0] } },
      reportedBounceCount: { $sum: { $cond: [{ $ne: [{ $ifNull: ["$bounceReportedAt", null] }, null] }, 1, 0] } },
    } },
  ]);
  const byRun = new Map(counts.map(row => [String(row._id), row]));
  const analytics = runs.map(run => ({ ...run, repliedCount: byRun.get(String(run._id))?.repliedCount || 0, reportedBounceCount: byRun.get(String(run._id))?.reportedBounceCount || 0 }));
  res.json({
    success: true,
    data: { runs: analytics, total, page, pageSize: PAGE_SIZE },
  });
}));

// Individual execution report.
scoped.get(
  "/campaigns/:id/runs/:runId",
  handle(async (req, res) => {
    const run = await EmailCampaignRun.findOne({
      _id: parse(idSchema, req.params.runId),
      organization: organization(res),
      campaign: campaignId(req),
    }).lean();

    if (!run) {
      throw new ApiError(404, "Execution not found.");
    }

    res.json({ success: true, data: run });
  })
);

// Paginated recipient report.
scoped.get(
  "/campaigns/:id/runs/:runId/recipients",
  handle(async (req, res) => {
    const org = organization(res);
    const id = campaignId(req);
    const runId = parse(idSchema, req.params.runId);
    const page = pageNumber(req);

    const run = await EmailCampaignRun.exists({
      _id: runId,
      organization: org,
      campaign: id,
    });

    if (!run) {
      throw new ApiError(404, "Execution not found.");
    }

    const filter = {
      organization: org,
      campaign: id,
      run: runId,
    };

    const [recipients, total] = await Promise.all([
      EmailCampaignRunRecipient.find(filter)
        .select("-idempotencyKey")
        .sort({ _id: 1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      EmailCampaignRunRecipient.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        recipients,
        total,
        page,
        pageSize: PAGE_SIZE,
      },
    });
  })
);


const senderInputSchema = z.object({
  name: z.string().trim().min(2).max(150),
  fromName: z.string().trim().max(150).regex(/^[^\r\n]*$/),
  fromEmail: emailSchema,
  provider: z.enum(["smtp", "api"]),
}).strict();

const emailBlockAppearanceSchema = z.object({
  backgroundColor: z.string()
    .regex(/^#[a-fA-F0-9]{6}$/).optional(),
  textColor: z.string()
    .regex(/^#[a-fA-F0-9]{6}$/).optional(),
  fontFamily: z.enum([
    "Arial", "Georgia", "Verdana", "Tahoma",
  ]).optional(),
  fontSize: z.number().int().min(10).max(48).optional(),
  fontWeight: z.enum(["normal", "bold"]).optional(),
  letterSpacing: z.number().min(0).max(5).optional(),
  alignment: z.enum(["left", "center", "right"]).optional(),
  paddingX: z.number().int().min(0).max(48).optional(),
  paddingY: z.number().int().min(0).max(48).optional(),
  imageWidth: z.number().int().min(10).max(100).optional(),
  cornerRadius: z.number().int().min(0).max(24).optional(),
}).strict();

const templateInputSchema = z.object({
  templateType: z.enum(["custom", "dynamic"]).default("custom"),
  designBlocks: z.array(z.object({
    appearance: emailBlockAppearanceSchema.optional(),
    catalogDisplay: z.object({
      showPrice: z.boolean(),
      showMrp: z.boolean(),
      showDiscount: z.boolean(),
    }).strict().optional(),
    hideProductButton: z.boolean().optional(),
    dynamicCollection: z.object({
      collectionId: z.string().regex(/^[a-fA-F0-9]{24}$/),
      productCount: z.number().int().min(1).max(24),
      columns: z.union([
        z.literal(1),
        z.literal(2),
        z.literal(3),
      ]),
      showPrice: z.boolean(),
      showMrp: z.boolean(),
      showDiscount: z.boolean(),
      showButton: z.boolean(),
    }).strict().optional(),
    catalogProductId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
    catalogCollectionId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
    catalogSnapshot: z.object({
      sellingPrice: z.number().min(0),
      mrp: z.number().min(0).nullable(),
      currency: z.string().regex(/^[A-Z]{3}$/),
    }).strict().optional(),
    id: z.string().max(100),
    type: z.enum([
      "heading", "text", "image",
      "button", "divider", "product", "advanced_card", "dynamic_collection"
    ]),
    content: z.string().max(10000),
    image: z.string().max(2000),
    link: z.string().max(2000),
    price: z.string().max(200),
    columns: z.union([
      z.literal(1), z.literal(2), z.literal(3)
    ]).optional(),
    mrp: z.string().max(200).optional(),
    advancedCard: z.object({
      imagePosition: z.enum(["left", "right", "top", "bottom"]),
      imageWidth: z.number().int().min(25).max(75),
      alignment: z.enum(["left", "center", "right"]),
      verticalAlignment: z.enum(["top", "middle", "bottom"]),
      description: z.string().max(10000),
      buttonText: z.string().max(200),
      backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      headingColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      buttonColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      buttonTextColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      borderColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      borderWidth: z.number().int().min(0).max(5),
      borderRadius: z.number().int().min(0).max(30),
      padding: z.number().int().min(0).max(40),
      gap: z.number().int().min(0).max(30),
      headingSize: z.number().int().min(12).max(40),
      textSize: z.number().int().min(10).max(24),
      fontFamily: z.enum(["Arial", "Georgia", "Verdana", "Tahoma"]),
      headingBold: z.boolean(),
      showPrice: z.boolean(),
      showButton: z.boolean(),
    }).strict().optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }).strict()).max(50).default([]),
  name: z.string().trim().min(2).max(150),
  subject: z.string().trim().min(1).max(250).regex(/^[^\r\n]+$/),
  html: z.string().trim().min(1).max(250000),
  text: z.string().max(50000).default(""),
  isActive: z.boolean().default(true),
}).strict();

const senderFields =
  "_id name fromName fromEmail provider verificationStatus enabled createdAt";

scoped.get("/senders", handle(async (req, res) => {
  const page = pageNumber(req);
  const filter = { organization: organization(res) };

  const [senders, total] = await Promise.all([
    EmailSender.find(filter)
      .select(senderFields)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    EmailSender.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { senders, total, page, pageSize: PAGE_SIZE },
  });
}));

scoped.post("/senders", handle(async (req, res) => {
  const data = parse(senderInputSchema, req.body);
  const org = organization(res);

  try {
    const sender = await EmailSender.create({
      ...data,
      organization: org,
      enabled: false,
      verificationStatus: "pending",
      createdBy: actor(req),
    });

    res.status(201).json({
      success: true,
      data: { _id: sender._id },
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new ApiError(409, "Sender email already exists.");
    }
    throw error;
  }
}));

scoped.patch("/senders/:id", handle(async (req, res) => {
  const data = parse(senderInputSchema, req.body);

  try {
    const sender = await EmailSender.findOneAndUpdate(
      {
        _id: parse(idSchema, req.params.id),
        organization: organization(res),
      },
      {
        $set: {
          ...data,
          enabled: false,
          verificationStatus: "pending",
          verifiedSettingsRevision: null,
          verifiedAt: null,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select(senderFields);

    if (!sender) {
      throw new ApiError(404, "Sender not found.");
    }

    res.json({ success: true, data: sender });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new ApiError(409, "Sender email already exists.");
    }
    throw error;
  }
}));

// Shared ready-made email templates.
scoped.get("/template-library", handle(async (_req, res) => {
  const templates = await listEmailTemplateLibrary();

  res.json({
    success: true,
    data: { templates },
  });
}));

scoped.get("/template-library/:id", handle(async (req, res) => {
  await listEmailTemplateLibrary();

  const template = await EmailTemplateLibrary.findOne({
    _id: parse(idSchema, req.params.id),
    isActive: true,
  }).lean();

  if (!template) {
    throw new ApiError(404, "Library template not found.");
  }

  res.json({
    success: true,
    data: template,
  });
}));


const libraryMetadataSchema = z.object({
  name: z.string().trim().min(2).max(150),
  subject: z.string().trim().min(1).max(250).regex(/^[^\r\n]+$/),
  category: z.enum([
    "Products", "Promotions", "Brand", "Seasonal",
  ]),
  description: z.string().trim().max(2000),
  accentColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
}).strict();

scoped.patch(
  "/template-library/:id/metadata",
  handle(async (req, res) => {
    const id = parse(idSchema, req.params.id);
    const input = parse(libraryMetadataSchema, req.body);

    const template = await EmailTemplateLibrary.findByIdAndUpdate(
      id,
      { $set: input },
      { returnDocument: "after", runValidators: true }
    ).lean();

    if (!template) {
      throw new ApiError(404, "Library template not found.");
    }

    res.json({
      success: true,
      data: template,
    });
  })
);


// Master designs are independent of organization catalog data.

const masterDesignSchema = z.object({
  name: z.string().trim().min(2).max(150),
  subject: z.string().trim().min(1).max(250).regex(/^[^\r\n]+$/),
  category: z.enum([
    "Products", "Promotions", "Brand", "Seasonal",
  ]),
  description: z.string().trim().max(2000),
  templateType: z.enum(["custom", "dynamic"]),
  accentColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  designBlocks: z.array(
    z.object({
      appearance: emailBlockAppearanceSchema.optional(),
      id: z.string().min(1).max(100),
      type: z.enum([
        "heading", "text", "image", "button",
        "divider", "product", "advanced_card",
        "dynamic_collection",
      ]),
      content: z.string().max(10000),
      image: z.string().max(2000),
      link: z.string().max(2000),
      price: z.string().max(100),
      mrp: z.string().max(100).optional(),
      color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
      columns: z.union([
        z.literal(1), z.literal(2), z.literal(3),
      ]).optional(),
      hideProductButton: z.boolean().optional(),
      advancedCard: z.object({
        imagePosition: z.enum(["left", "right", "top", "bottom"]),
        imageWidth: z.number().min(25).max(75),
        alignment: z.enum(["left", "center", "right"]),
        verticalAlignment: z.enum(["top", "middle", "bottom"]),
        description: z.string().max(10000),
        buttonText: z.string().max(150),
        backgroundColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
        textColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
        headingColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
        buttonColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
        buttonTextColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
        borderColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
        borderWidth: z.number().min(0).max(5),
        borderRadius: z.number().min(0).max(30),
        padding: z.number().min(0).max(40),
        gap: z.number().min(0).max(30),
        headingSize: z.number().min(12).max(40),
        textSize: z.number().min(10).max(24),
        fontFamily: z.enum([
          "Arial", "Georgia", "Verdana", "Tahoma",
        ]),
        headingBold: z.boolean(),
        showPrice: z.boolean(),
        showButton: z.boolean(),
      }).strict().optional(),
      dynamicCollection: z.object({
        collectionId: z.literal(""),
        productCount: z.number().int().min(1).max(24),
        columns: z.union([
          z.literal(1), z.literal(2), z.literal(3),
        ]),
        showPrice: z.boolean(),
        showMrp: z.boolean(),
        showDiscount: z.boolean(),
        showButton: z.boolean(),
      }).strict().optional(),
    }).strict()
  ).min(1).max(50),
}).strict();

function validateMasterDesign(body: unknown) {
  const data = parse(masterDesignSchema, body);

  const ids = new Set<string>();
  let expandedCount = 0;
  let dynamicCount = 0;

  for (const block of data.designBlocks) {
    if (ids.has(block.id)) {
      throw new ApiError(400, "Duplicate design block ID.");
    }

    ids.add(block.id);

    if (block.type === "dynamic_collection") {
      if (!block.dynamicCollection) {
        throw new ApiError(
          400, "Dynamic collection settings are required."
        );
      }

      dynamicCount++;
      expandedCount += block.dynamicCollection.productCount;
    } else {
      expandedCount++;

      if (block.dynamicCollection) {
        throw new ApiError(
          400, "Invalid dynamic collection settings."
        );
      }
    }

    if (
      (block.type === "advanced_card") !==
      Boolean(block.advancedCard)
    ) {
      throw new ApiError(400, "Invalid Advanced Card settings.");
    }

    // Shared master templates must not contain
    // organization-owned images or destination links.
    if (
      (block.image && !isMasterSampleImage(block.image)) ||
      block.link
    ) {
      throw new ApiError(
        400,
        "Master templates may only use approved sample images. Organizations supply their own images and destination links."
      );
    }
  }

  if (expandedCount > 50) {
    throw new ApiError(
      400, "Expanded template exceeds 50 blocks."
    );
  }

  if (
    (data.templateType === "dynamic" && !dynamicCount) ||
    (data.templateType === "custom" && dynamicCount)
  ) {
    throw new ApiError(
      400, "Template type must match its design blocks."
    );
  }

  return data;
}

router.post(
  "/admin/template-library",
  handle(async (req, res) => {
    const data = validateMasterDesign(req.body);

    const template = await EmailTemplateLibrary.create({
      ...data,
      key: "custom-" + randomUUID(),
      layout: "custom",
      isActive: false,
      isSystemTemplate: false,
    });

    res.status(201).json({
      success: true,
      data: template,
    });
  })
);

router.patch(
  "/admin/template-library/:id/design",
  handle(async (req, res) => {
    const id = parse(idSchema, req.params.id);
    const data = validateMasterDesign(req.body);

    const template = await EmailTemplateLibrary.findByIdAndUpdate(
      id,
      {
        $set: {
          ...data,
          isActive: false,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).lean();

    if (!template) {
      throw new ApiError(404, "Library template not found.");
    }

    res.json({
      success: true,
      data: template,
    });
  })
);

router.use("/admin/:organizationId", scoped);

scoped.get("/templates", handle(async (req, res) => {
  const page = pageNumber(req);
  const filter = { organization: organization(res) };

  const [templates, total] = await Promise.all([
    EmailTemplate.find(filter)
      .select("-html -text")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    EmailTemplate.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { templates, total, page, pageSize: PAGE_SIZE },
  });
}));

scoped.get("/templates/:id", handle(async (req, res) => {
  const template = await EmailTemplate.findOne({
    _id: parse(idSchema, req.params.id),
    organization: organization(res),
  }).lean();

  if (!template) {
    throw new ApiError(404, "Template not found.");
  }

  res.json({ success: true, data: template });
}));

scoped.post("/templates", handle(async (req, res) => {
  const data = parse(templateInputSchema, req.body);
  try {
    await validateEmailCatalogProducts(
      String(organization(res)),
      data.designBlocks,
      "design"
    );
      await validateDynamicCollections(
        String(organization(res)),
        data.designBlocks || []
      );
  } catch (error) {
    throw new ApiError(
      400,
      error instanceof Error
        ? error.message
        : "Invalid catalog product references."
    );
  }


  const template = await EmailTemplate.create({
    ...data,
    organization: organization(res),
    createdBy: actor(req),
  });

  res.status(201).json({
    success: true,
    data: template,
  });
}));

scoped.patch("/templates/:id", handle(async (req, res) => {
  const data = parse(templateInputSchema, req.body);
  try {
    await validateEmailCatalogProducts(
      String(organization(res)),
      data.designBlocks,
      "design"
    );
      await validateDynamicCollections(
        String(organization(res)),
        data.designBlocks || []
      );
  } catch (error) {
    throw new ApiError(
      400,
      error instanceof Error
        ? error.message
        : "Invalid catalog product references."
    );
  }


  const template = await EmailTemplate.findOneAndUpdate(
    {
      _id: parse(idSchema, req.params.id),
      organization: organization(res),
    },
    { $set: data },
    { returnDocument: "after", runValidators: true }
  );

  if (!template) {
    throw new ApiError(404, "Template not found.");
  }

  res.json({ success: true, data: template });
}));

scoped.get("/configuration", handle(async (_req, res) => {
  const org = organization(res);

  const [senders, templates] = await Promise.all([
    EmailSender.find({ organization: org })
      .select(senderFields)
      .sort({ name: 1, _id: 1 })
      .limit(1000)
      .lean(),

    EmailTemplate.find({ organization: org })
      .select("_id name subject isActive")
      .sort({ name: 1, _id: 1 })
      .limit(1000)
      .lean(),
  ]);

  res.json({
    success: true,
    data: { senders, templates },
  });
}));


// Schedule an explicitly confirmed future dry run.
scoped.post("/campaigns/:id/schedule", handle(async (req, res) => {
  const data = parse(z.object({
    confirmed: z.literal(true),
    mode: z.enum(["dry_run", "live"]),
    scheduledAt: z.string().datetime({ offset: true }),
  }).strict(), req.body);

  const scheduledAt = new Date(data.scheduledAt);

  if (
    !Number.isFinite(scheduledAt.getTime()) ||
    scheduledAt.getTime() <= Date.now()
  ) {
    throw new ApiError(
      400,
      "Scheduled time has already passed. Please select a future date and time (IST)."
    );
  }

  const org = organization(res);
  const id = campaignId(req);
  const requestId = randomUUID();

  const campaign = await mongoose.connection.transaction(async session => {
    const updated = await EmailCampaign.findOneAndUpdate(
      {
        _id: id,
        organization: org,
        executionMode: data.mode,
        status: { $in: editableStatuses },
      },
      {
        $set: {
          status: "scheduled",
          scheduledAt,
          scheduledRequestId: requestId,
          scheduleError: "",
          updatedBy: actor(req),
        },
      },
      {
        session,
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!updated) {
      throw new ApiError(409, "Campaign is unavailable for scheduling.");
    }

    if (data.mode === "live") {
      await requireLiveEmailConfiguration(org, updated.sender, session);
    }

    const total = await EmailCampaignRecipient.countDocuments({
      organization: org,
      campaign: id,
    }).session(session);

    if (!total) {
      throw new ApiError(400, "Add at least one recipient.");
    }

    if (scheduledAt.getTime() <= Date.now()) {
      throw new ApiError(
        400,
        "Scheduled time has already passed. Please select a future date and time (IST)."
      );
    }

    return updated.toObject();
  });

  res.json({
    success: true,
    data: campaign,
    message: "Email campaign scheduled.",
  });
}));

scoped.post("/campaigns/:id/cancel-schedule", handle(async (req, res) => {
  parse(z.object({
    confirmed: z.literal(true),
  }).strict(), req.body);

  const campaign = await EmailCampaign.findOneAndUpdate(
    {
      _id: campaignId(req),
      organization: organization(res),
      status: "scheduled",
      executionMode: { $in: ["dry_run", "live"] },
    },
    {
      $set: {
        status: "cancelled",
        scheduledAt: null,
        scheduledRequestId: "",
        scheduleError: "",
        updatedBy: actor(req),
      },
    },
    { returnDocument: "after", runValidators: true }
  );

  if (!campaign) {
    throw new ApiError(
      409,
      "Campaign is no longer awaiting scheduled execution."
    );
  }

  res.json({ success: true, data: campaign });
}));


scoped.get("/suppression", handle(async (req, res) => {
  const org = organization(res);
  const page = pageNumber(req);

  const filter = { organization: org };

  const [rows, total] = await Promise.all([
    EmailSuppression.find(filter)
      .select("email reason suppressedAt")
      .sort({ suppressedAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    EmailSuppression.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { rows, total, page, pageSize: PAGE_SIZE },
  });
}));

scoped.post("/suppression", handle(async (req, res) => {
  const data = parse(z.object({
    email: emailSchema,
    confirmed: z.literal(true),
  }).strict(), req.body);

  await suppressEmailAddress(
    organization(res),
    data.email,
    "manual"
  );

  res.json({
    success: true,
    message: "Email address suppressed.",
  });
}));


scoped.post("/campaigns/:id/control", handle(async (req, res) => {
  const data = parse(z.object({
    confirmed: z.literal(true),
    action: z.enum(["pause", "resume", "cancel"]),
  }).strict(), req.body);

  const org = organization(res);
  const id = campaignId(req);

  await mongoose.connection.transaction(async session => {
    const run = await EmailCampaignRun.findOne({
      organization: org,
      campaign: id,
      mode: "live",
      status: { $in: ["queued", "running", "paused"] },
    }).sort({ runNumber: -1 }).session(session).lean();

    if (!run) {
      throw new ApiError(409, "No active live execution.");
    }

    if (data.action === "pause") {
      if (!["queued", "running"].includes(run.status)) {
        throw new ApiError(409, "Campaign is already paused.");
      }

      await EmailCampaignRun.updateOne(
        { _id: run._id, organization: org },
        {
          $set: {
            status: "paused",
            nextExecutionAt: null,
          },
        },
        { session }
      );

      await EmailCampaign.updateOne(
        { _id: id, organization: org, status: "running" },
        { $set: { status: "paused", updatedBy: actor(req) } },
        { session }
      );

      return;
    }

    if (data.action === "resume") {
      if (run.status !== "paused") {
        throw new ApiError(409, "Campaign is not paused.");
      }

      const config = await requireLiveEmailConfiguration(
        org, run.sender, session
      );

      if (config.settings.revision !== run.settingsRevision) {
        throw new ApiError(
          409,
          "SMTP settings changed. Cancel and retrigger the campaign."
        );
      }

      await EmailCampaignRun.updateOne(
        { _id: run._id, organization: org },
        {
          $set: {
            status: "running",
            nextExecutionAt: new Date(),
            lastError: "",
          },
        },
        { session }
      );

      await EmailCampaign.updateOne(
        { _id: id, organization: org, status: "paused" },
        { $set: { status: "running", updatedBy: actor(req) } },
        { session }
      );

      return;
    }

    const cancelled = await EmailCampaignRunRecipient.updateMany(
      {
        organization: org,
        run: run._id,
        status: "pending",
      },
      { $set: { status: "cancelled" } },
      { session }
    );

    await EmailCampaignRun.updateOne(
      { _id: run._id, organization: org },
      {
        $set: {
          status: "cancelled",
          completedAt: new Date(),
          nextExecutionAt: null,
        },
        $inc: { cancelledCount: cancelled.modifiedCount },
      },
      { session }
    );

    await EmailCampaign.updateOne(
      {
        _id: id,
        organization: org,
        status: { $in: ["running", "paused"] },
      },
      {
        $set: {
          status: "cancelled",
          updatedBy: actor(req),
        },
      },
      { session }
    );
  });

  res.json({ success: true });
}));

export default router;
