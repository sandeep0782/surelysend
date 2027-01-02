import {
  validatePlivoCampaignContacts,
} from "../services/telephony/plivoCampaignAuthorization.js";

import {
  plivoStreamingEnabled,
} from "../services/telephony/plivoGeminiBridge.js";

import {
  controlVoiceCampaign,
  type VoiceCampaignControlAction,
} from "../services/voiceCampaignControlService.js";

import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";

import mongoose, { Types } from "mongoose";
import { z } from "zod";

import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware.js";

import { Organization } from "../models/Organization.js";
import { VoiceAgent } from "../models/VoiceAgent.js";
import VoiceCampaign from "../models/VoiceCampaign.js";
import Contact from "../models/Contact.js";
import VoiceCampaignRecipient from "../models/VoiceCampaignRecipient.js";
import VoiceCampaignRun from "../models/VoiceCampaignRun.js";
import {
  queueVoiceCampaignExecution,
  VoiceCampaignExecutionError,
} from "../services/voiceCampaignExecutionService.js";
import VoiceCampaignRunRecipient from "../models/VoiceCampaignRunRecipient.js";

const router = Router();
const PAGE_SIZE = 25;

const idSchema = z.string().regex(/^[a-f0-9]{24}$/i);

const timeSchema = z.string().regex(
  /^([01][0-9]|2[0-3]):[0-5][0-9]$/
);

const executionModeSchema = z.enum([
  "dry_run",
  "telephone_simulation",
  "telephone_live",
]);

function telephoneCampaignsEnabled() {
  return process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED === "true";
}

function liveCampaignsEnabled(req: Request) {
  return (
    req.authUser?.role === "super-admin" &&
    process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED === "true" &&
    process.env.VOICE_CAMPAIGN_WORKER_ENABLED === "true" &&
    telephoneCampaignsEnabled() &&
    plivoStreamingEnabled()
  );
}

const createSchema = z.object({
  executionMode: executionModeSchema.default("dry_run"),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).default(""),
  voiceAgent: idSchema,
  scheduledAt: z.string().datetime({ offset: true }).nullable().default(null),
  timezone: z.literal("Asia/Kolkata").default("Asia/Kolkata"),
  callingWindowStart: timeSchema.default("10:00"),
  callingWindowEnd: timeSchema.default("18:00"),
  maxAttempts: z.number().int().min(1).max(3).default(1),
  retryIntervalMinutes: z.number().int().min(60).max(10080).default(1440),
  maxCallDurationSeconds: z.number().int().min(30).max(300).default(180),
  dailyCallLimit: z.number().int().min(1).max(1000).default(100),
}).strict();

const updateSchema = createSchema
  .omit({ executionMode: true })
  .partial().strict().refine(
  data => Object.keys(data).length > 0,
  "At least one field is required."
);

function validId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[a-f0-9]{24}$/i.test(value);
}

function fail(res: Response, status: number, message: string) {
  res.status(status).json({ success: false, message });
}

function canManage(req: Request) {
  return [
    "super-admin",
    "organization-admin",
    "campaign-manager",
  ].includes(req.authUser?.role || "");
}

function organizationId(res: Response) {
  return new Types.ObjectId(res.locals.voiceCampaignOrganizationId);
}

async function requireOrganization(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const user = req.authUser;

  if (
    !user ||
    !validId(user.id) ||
    !validId(user.organizationId) ||
    !["organization-admin", "campaign-manager", "viewer"].includes(user.role)
  ) {
    fail(res, 403, "Organization access required.");
    return;
  }

  try {
    const active = await Organization.exists({
      _id: user.organizationId,
      status: "active",
    });

    if (!active) {
      fail(res, 403, "Organization is inactive or unavailable.");
      return;
    }

    res.locals.voiceCampaignOrganizationId = user.organizationId;
    next();
  } catch {
    fail(res, 500, "Unable to verify organization access.");
  }
}

async function requireAdminOrganization(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const id = req.params.organizationId;

  if (!validId(id) || !validId(req.authUser?.id)) {
    fail(res, 400, "Invalid organization or user ID.");
    return;
  }

  try {
    const active = await Organization.exists({
      _id: id,
      status: "active",
    });

    if (!active) {
      fail(res, 404, "Active organization not found.");
      return;
    }

    res.locals.voiceCampaignOrganizationId = id;
    next();
  } catch {
    fail(res, 500, "Unable to verify organization access.");
  }
}

function requireManager(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!canManage(req)) {
    fail(res, 403, "Voice campaign management permission required.");
    return;
  }

  if (
    !req.is("application/json") ||
    req.get("Sec-Fetch-Site") === "cross-site"
  ) {
    fail(res, 400, "A same-origin JSON request is required.");
    return;
  }

  next();
}

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.use(authenticateUser);

async function listCampaigns(req: Request, res: Response) {
  const page = req.query.page ?? "1";

  if (
    typeof page !== "string" ||
    !/^[1-9][0-9]{0,3}$/.test(page)
  ) {
    fail(res, 400, "Invalid page number.");
    return;
  }

  try {
    const filter = { organization: organizationId(res) };

    const [campaigns, total] = await Promise.all([
      VoiceCampaign.find(filter)
        .populate("voiceAgent", "name language purpose isActive")
        .sort({ createdAt: -1, _id: -1 })
        .skip((Number(page) - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      VoiceCampaign.countDocuments(filter),
    ]);

    const recipientCounts = await VoiceCampaignRecipient.aggregate([
      {
        $match: {
          organization: filter.organization,
          campaign: {
            $in: campaigns.map(campaign => campaign._id),
          },
        },
      },
      {
        $group: {
          _id: "$campaign",
          totalRecipients: { $sum: 1 },
        },
      },
    ]);

    const countMap = new Map<string, number>(
      recipientCounts.map(item => [
        item._id.toString(),
        item.totalRecipients,
      ]),
    );

    const campaignsWithCounts = campaigns.map(campaign => ({
      ...campaign,
      totalRecipients: countMap.get(campaign._id.toString()) ?? 0,
    }));

    res.json({
      success: true,
      data: {
        campaigns: campaignsWithCounts,
        total,
        page: Number(page),
        pageSize: PAGE_SIZE,
        canManage: canManage(req),
        telephoneSimulationEnabled: telephoneCampaignsEnabled(),
        liveCallingEnabled: liveCampaignsEnabled(req),
      },
    });
  } catch {
    fail(res, 500, "Unable to load voice campaigns.");
  }
}

async function createCampaign(req: Request, res: Response) {
  const parsed = createSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Invalid voice campaign configuration.");
    return;
  }

  const data = parsed.data;

  if (data.executionMode === "telephone_live") {
    if (!liveCampaignsEnabled(req)) {
      fail(res, 403, "Live campaign pilot is disabled.");
      return;
    }

    if (
      data.maxAttempts !== 1 ||
      data.maxCallDurationSeconds > 60
    ) {
      fail(res, 400, "Live campaigns require one attempt per recipient and a maximum duration of 60 seconds.");
      return;
    }
  }

  if (
    data.executionMode === "telephone_simulation" &&
    !telephoneCampaignsEnabled()
  ) {
    fail(res, 403, "Telephone campaign simulation is disabled.");
    return;
  }

  if (data.callingWindowStart >= data.callingWindowEnd) {
    fail(res, 400, "Calling window end must be after start.");
    return;
  }

  if (
    data.scheduledAt &&
    new Date(data.scheduledAt).getTime() <= Date.now()
  ) {
    fail(res, 400, "Scheduled time has already passed. Please select a future date and time (IST).");
    return;
  }

  try {
    const organization = organizationId(res);

    const agent = await VoiceAgent.exists({
      _id: data.voiceAgent,
      organization,
    });

    if (!agent) {
      fail(res, 404, "Voice agent not found in this organization.");
      return;
    }

    const campaign = await VoiceCampaign.create({
      ...data,
      organization,
      status: "draft",
      provider: "gemini",
      executionMode: data.executionMode,
      createdBy: req.authUser!.id,
      updatedBy: req.authUser!.id,
    });

    res.status(201).json({
      success: true,
      data: campaign,
    });
  } catch {
    fail(res, 500, "Unable to create voice campaign.");
  }
}

async function getCampaign(req: Request, res: Response) {
  if (!validId(req.params.id)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  try {
    const organization = organizationId(res);

    const campaign = await VoiceCampaign.findOne({
      _id: req.params.id,
      organization,
    })
      .populate("voiceAgent", "name language purpose isActive")
      .lean();

    if (!campaign) {
      fail(res, 404, "Voice campaign not found.");
      return;
    }

    const filter = {
      organization,
      campaign: req.params.id,
    };

    const [totalRecipients, totalRuns] = await Promise.all([
      VoiceCampaignRecipient.countDocuments(filter),
      VoiceCampaignRun.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        campaign,
        totalRecipients,
        totalRuns,
        canManage: canManage(req),
        telephoneSimulationEnabled: telephoneCampaignsEnabled(),
        liveCallingEnabled: liveCampaignsEnabled(req),
      },
    });
  } catch {
    fail(res, 500, "Unable to load voice campaign.");
  }
}

async function updateCampaign(req: Request, res: Response) {
  if (!validId(req.params.id)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  const parsed = updateSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Invalid campaign changes.");
    return;
  }

  try {
    const organization = organizationId(res);
    const filter = { _id: req.params.id, organization };

    const current = await VoiceCampaign.findOne(filter);

    if (!current) {
      fail(res, 404, "Voice campaign not found.");
      return;
    }

    if (!["draft", "completed", "failed", "cancelled"].includes(current.status)) {
      fail(res, 409, "Campaign cannot be edited while execution or scheduling is active.");
      return;
    }

    if (current.executionMode === "telephone_live") {
      if (req.authUser?.role !== "super-admin") {
        fail(res, 403, "Super Admin access required.");
        return;
      }

      if (
        (parsed.data.maxAttempts ?? current.maxAttempts) !== 1 ||
        (parsed.data.maxCallDurationSeconds ?? current.maxCallDurationSeconds) > 60
      ) {
        fail(res, 400, "Live campaigns allow one attempt and a maximum duration of 60 seconds.");
        return;
      }
    }

    const data = parsed.data;

    const start =
      data.callingWindowStart ?? current.callingWindowStart;

    const end =
      data.callingWindowEnd ?? current.callingWindowEnd;

    if (start >= end) {
      fail(res, 400, "Calling window end must be after start.");
      return;
    }

    if (
      data.scheduledAt &&
      new Date(data.scheduledAt).getTime() <= Date.now()
    ) {
      fail(res, 400, "Scheduled time has already passed. Please select a future date and time (IST).");
      return;
    }

    if (data.voiceAgent) {
      const agent = await VoiceAgent.exists({
        _id: data.voiceAgent,
        organization,
      });

      if (!agent) {
        fail(res, 404, "Voice agent not found in this organization.");
        return;
      }
    }

    const updated = await VoiceCampaign.findOneAndUpdate(
      {
        ...filter,
        status: current.status,
        updatedAt: current.updatedAt,
      },
      {
        $set: {
          ...data,
          updatedBy: req.authUser!.id,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!updated) {
      fail(res, 409, "Campaign changed. Refresh and try again.");
      return;
    }

    res.json({ success: true, data: updated });
  } catch {
    fail(res, 500, "Unable to update voice campaign.");
  }
}

async function deleteCampaign(req: Request, res: Response) {
  if (!validId(req.params.id)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  try {
    const organization = organizationId(res);
    const filter = { _id: req.params.id, organization };

    const campaign = await VoiceCampaign.findOne(filter);

    if (!campaign) {
      fail(res, 404, "Voice campaign not found.");
      return;
    }

    if (campaign.status !== "draft") {
      fail(res, 409, "Only draft campaigns can be deleted.");
      return;
    }

    const childFilter = {
      organization,
      campaign: req.params.id,
    };

    const [recipients, runs] = await Promise.all([
      VoiceCampaignRecipient.exists(childFilter),
      VoiceCampaignRun.exists(childFilter),
    ]);

    if (recipients || runs) {
      fail(res, 409, "Campaign contains recipients or execution history.");
      return;
    }

    const deleted = await VoiceCampaign.findOneAndDelete({
      ...filter,
      status: "draft",
      updatedAt: campaign.updatedAt,
    });

    if (!deleted) {
      fail(res, 409, "Campaign changed. Refresh and try again.");
      return;
    }

    res.json({
      success: true,
      data: { _id: req.params.id },
    });
  } catch {
    fail(res, 500, "Unable to delete voice campaign.");
  }
}


async function listAvailableContacts(req: Request, res: Response) {
  const page = req.query.page ?? "1";
  const search = req.query.search ?? "";

  if (
    typeof page !== "string" ||
    !/^[1-9][0-9]{0,3}$/.test(page) ||
    typeof search !== "string" ||
    search.length > 100
  ) {
    fail(res, 400, "Invalid contact search.");
    return;
  }

  try {
    const organization = organizationId(res);

    const filter: Record<string, unknown> = {
      organization,
      isActive: true,
    };

    if (search.trim()) {
      const escaped = Array.from(search.trim())
        .map(char =>
          ".*+?^$()[]{}|".includes(char) || char.charCodeAt(0) === 92
            ? String.fromCharCode(92) + char
            : char
        ).join("");

      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { phoneNumber: { $regex: escaped } },
        { city: { $regex: escaped, $options: "i" } },
      ];
    }

    const [contacts, total] = await Promise.all([
      Contact.find(filter)
 .select("_id name phoneNumber city state")
        .sort({ createdAt: -1, _id: -1 })
        .skip((Number(page) - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      Contact.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        contacts,
        total,
        page: Number(page),
        pageSize: PAGE_SIZE,
      },
    });
  } catch {
    fail(res, 500, "Unable to load Master Contacts.");
  }
}

const addRecipientsSchema = z.object({
  contactIds: z.array(idSchema).min(1).max(1000),
}).strict();

async function addVoiceRecipients(req: Request, res: Response) {
  if (!validId(req.params.id)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  const parsed = addRecipientsSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Select 1 to 1000 valid contacts.");
    return;
  }

  const session = await mongoose.startSession();

  try {
    const data = await session.withTransaction(async () => {
      const organization = organizationId(res);

      // Serialize contact editing with campaign execution.
      const campaign = await VoiceCampaign.findOneAndUpdate({
        _id: req.params.id,
        organization,
        status: {
          $in: ["draft", "completed", "failed", "cancelled"],
        },
      }, {
        $set: { updatedBy: req.authUser!.id },
      }, {
        session,
        returnDocument: "after",
        runValidators: true,
      });

      if (!campaign) {
        throw new VoiceCampaignExecutionError(
          409, "Campaign recipients cannot be edited during execution."
        );
      }

      const contactIds = [...new Set(
        parsed.data.contactIds.map(id => id.toLowerCase())
      )];

      const contacts = await Contact.find({
        _id: { $in: contactIds },
        organization,
        isActive: true,
 }).select("_id name phoneNumber voiceConsentStatus voiceConsentSource voiceConsentAt")
        .session(session).lean();

      if (contacts.length !== contactIds.length) {
        throw new VoiceCampaignExecutionError(
          400, "One or more selected contacts are unavailable."
        );
      }

      if (campaign.executionMode === "telephone_live") {
        if (req.authUser?.role !== "super-admin") {
          throw new VoiceCampaignExecutionError(
            403, "Super Admin access is required."
          );
        }

        try {
          await validatePlivoCampaignContacts({
            organizationId: String(organization),
            contacts: contacts.map(contact => ({
              contactId: String(contact._id),
              snapshotPhoneNumber: contact.phoneNumber,
            })),
            session,
          });
        } catch (error) {
          throw new VoiceCampaignExecutionError(
            400,
            error instanceof Error
              ? error.message
              : "Contact authorization failed."
          );
        }
      }

      const operations = contacts.map(contact => ({
        updateOne: {
          filter: {
            organization,
            campaign: campaign._id,
            phoneNumber: contact.phoneNumber,
          },
          update: {
            $setOnInsert: {
              organization,
              campaign: campaign._id,
              contact: contact._id,
              name: contact.name || "",
              phoneNumber: contact.phoneNumber,
              voiceConsentStatus: contact.voiceConsentStatus || "pending",
              voiceConsentSource: contact.voiceConsentSource || "",
              voiceConsentAt: contact.voiceConsentAt || null,
              status: "pending",
              addedBy: req.authUser!.id,
            },
          },
          upsert: true,
        },
      }));

      const result = await VoiceCampaignRecipient.bulkWrite(
        operations,
        { ordered: true, session },
      );

      const totalRecipients =
        await VoiceCampaignRecipient.countDocuments({
          organization,
          campaign: campaign._id,
        }).session(session);

      if (totalRecipients > 10000) {
        throw new VoiceCampaignExecutionError(
          400, "A campaign supports up to 10,000 recipients."
        );
      }

      return {
        selected: contactIds.length,
        inserted: result.upsertedCount,
        duplicates: contacts.length - result.upsertedCount,
        totalRecipients,
      };
    });

    res.json({ success: true, data });
  } catch (error) {
    if (error instanceof VoiceCampaignExecutionError) {
      fail(res, error.statusCode, error.message);
      return;
    }

    fail(res, 500, "Unable to add voice campaign contacts.");
  } finally {
    await session.endSession();
  }
}

async function listVoiceRecipients(req: Request, res: Response) {
  if (!validId(req.params.id)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  const page = req.query.page ?? "1";

  if (
    typeof page !== "string" ||
    !/^[1-9][0-9]{0,3}$/.test(page)
  ) {
    fail(res, 400, "Invalid page number.");
    return;
  }

  try {
    const organization = organizationId(res);

    const campaign = await VoiceCampaign.exists({
      _id: req.params.id,
      organization,
    });

    if (!campaign) {
      fail(res, 404, "Voice campaign not found.");
      return;
    }

    const filter = {
      organization,
      campaign: req.params.id,
    };

    const [recipients, total] = await Promise.all([
      VoiceCampaignRecipient.find(filter)
 .select("_id contact name phoneNumber status skipReason createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .skip((Number(page) - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      VoiceCampaignRecipient.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        recipients,
        total,
        page: Number(page),
        pageSize: PAGE_SIZE,
      },
    });
  } catch {
    fail(res, 500, "Unable to load voice campaign recipients.");
  }
}

async function removeVoiceRecipient(req: Request, res: Response) {
  if (!validId(req.params.id) || !validId(req.params.recipientId)) {
    fail(res, 400, "Invalid campaign or recipient ID.");
    return;
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const organization = organizationId(res);

      const campaign = await VoiceCampaign.findOneAndUpdate({
        _id: req.params.id,
        organization,
        status: {
          $in: ["draft", "completed", "failed", "cancelled"],
        },
      }, {
        $set: { updatedBy: req.authUser!.id },
      }, {
        session,
        returnDocument: "after",
      });

      if (!campaign) {
        throw new VoiceCampaignExecutionError(
          409, "Campaign recipients cannot be edited during execution."
        );
      }

      if (
        campaign.executionMode === "telephone_live" &&
        req.authUser?.role !== "super-admin"
      ) {
        throw new VoiceCampaignExecutionError(
          403, "Super Admin access required."
        );
      }

      // Remove only the current campaign membership.
      // Historical execution snapshots must remain immutable.
      const removed = await VoiceCampaignRecipient.findOneAndDelete({
        _id: req.params.recipientId,
        organization,
        campaign: campaign._id,
      }, { session });

      if (!removed) {
        throw new VoiceCampaignExecutionError(
          404, "Recipient not found."
        );
      }
    });

    res.json({
      success: true,
      data: { _id: req.params.recipientId },
    });
  } catch (error) {
    if (error instanceof VoiceCampaignExecutionError) {
      fail(res, error.statusCode, error.message);
      return;
    }

    fail(res, 500, "Unable to remove recipient.");
  } finally {
    await session.endSession();
  }
}

const startCampaignSchema = z.object({
  mode: executionModeSchema,
  confirmed: z.literal(true),
}).strict();

async function startVoiceCampaign(req: Request, res: Response) {
  if (!validId(req.params.id)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  const parsed = startCampaignSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Valid execution mode and confirmation are required.");
    return;
  }

  try {
    if (req.body?.mode === "telephone_live" && !liveCampaignsEnabled(req)) {
      fail(res, 403, "Live campaign pilot is disabled.");
      return;
    }

    const result = await queueVoiceCampaignExecution({
      organization: organizationId(res),
      campaignId: req.params.id,
      actorId: req.authUser!.id,
      mode: parsed.data.mode,
      action: req.path.endsWith("/retrigger")
        ? "retrigger"
        : "start",
    });

    res.status(202).json({
      success: true,
      data: result,
    });
  } catch (error) {
    if (error instanceof VoiceCampaignExecutionError) {
      fail(res, error.statusCode, error.message);
      return;
    }

    fail(
      res,
      500,
      "Unable to start voice campaign. Refresh before retrying.",
    );
  }
}

async function listVoiceCampaignRuns(req: Request, res: Response) {
  const page = req.query.page ?? "1";

  if (
    !validId(req.params.id) ||
    typeof page !== "string" ||
    !/^[1-9][0-9]{0,3}$/.test(page)
  ) {
    fail(res, 400, "Invalid campaign ID or page.");
    return;
  }

  try {
    const organization = organizationId(res);

    const campaign = await VoiceCampaign.exists({
      _id: req.params.id,
      organization,
    });

    if (!campaign) {
      fail(res, 404, "Voice campaign not found.");
      return;
    }

    const filter = {
      organization,
      campaign: req.params.id,
    };

    const [runs, total] = await Promise.all([
      VoiceCampaignRun.find(filter)
        .select("-__v")
        .sort({ runNumber: -1, _id: -1 })
        .skip((Number(page) - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      VoiceCampaignRun.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        runs,
        total,
        page: Number(page),
        pageSize: PAGE_SIZE,
      },
    });
  } catch {
    fail(res, 500, "Unable to load campaign execution history.");
  }
}

async function getVoiceCampaignRun(req: Request, res: Response) {
  if (
    !validId(req.params.id) ||
    !validId(req.params.runId)
  ) {
    fail(res, 400, "Invalid campaign or run ID.");
    return;
  }

  try {
    const organization = organizationId(res);

    const campaign = await VoiceCampaign.findOne({
      _id: req.params.id,
      organization,
    })
      .select("_id name status provider executionMode")
      .lean();

    if (!campaign) {
      fail(res, 404, "Voice campaign not found.");
      return;
    }

    const run = await VoiceCampaignRun.findOne({
      _id: req.params.runId,
      organization,
      campaign: req.params.id,
    })
      .select("-__v")
      .lean();

    if (!run) {
      fail(res, 404, "Campaign run not found.");
      return;
    }

    res.json({
      success: true,
      data: {
        campaign,
        run,
        liveCallingEnabled: false,
      },
    });
  } catch {
    fail(res, 500, "Unable to load campaign run.");
  }
}

async function listVoiceRunRecipients(req: Request, res: Response) {
  const page = req.query.page ?? "1";
  const status = req.query.status ?? "all";

  const allowedStatuses = [
    "all",
    "pending",
    "processing",
    "simulated",
    "skipped",
    "failed",
    "cancelled",
  ];

  if (
    !validId(req.params.id) ||
    !validId(req.params.runId) ||
    typeof page !== "string" ||
    !/^[1-9][0-9]{0,3}$/.test(page) ||
    typeof status !== "string" ||
    !allowedStatuses.includes(status)
  ) {
    fail(res, 400, "Invalid report filters.");
    return;
  }

  try {
    const organization = organizationId(res);

    const campaign = await VoiceCampaign.exists({
      _id: req.params.id,
      organization,
    });

    if (!campaign) {
      fail(res, 404, "Voice campaign not found.");
      return;
    }

    const run = await VoiceCampaignRun.exists({
      _id: req.params.runId,
      organization,
      campaign: req.params.id,
    });

    if (!run) {
      fail(res, 404, "Campaign run not found.");
      return;
    }

    const filter: Record<string, unknown> = {
      organization,
      campaign: req.params.id,
      run: req.params.runId,
    };

    if (status !== "all") {
      filter.status = status;
    }

    const [recipients, total] = await Promise.all([
      VoiceCampaignRunRecipient.find(filter)
        .select("-__v")
        .sort({ createdAt: 1, _id: 1 })
        .skip((Number(page) - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      VoiceCampaignRunRecipient.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        recipients,
        total,
        page: Number(page),
        pageSize: PAGE_SIZE,
        status,
      },
    });
  } catch {
    fail(res, 500, "Unable to load recipient execution report.");
  }
}

const scheduleVoiceCampaignSchema = z.object({
  mode: executionModeSchema,
  confirmed: z.literal(true),
  scheduledAt: z.string().datetime({ offset: true }),
}).strict();

const cancelVoiceScheduleSchema = z.object({
  confirmed: z.literal(true),
}).strict();

async function scheduleVoiceCampaign(req: Request, res: Response) {
  if (!validId(req.params.id)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  const parsed = scheduleVoiceCampaignSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Valid schedule and execution confirmation required.");
    return;
  }

  if (
    parsed.data.mode === "telephone_live" &&
    !liveCampaignsEnabled(req)
  ) {
    fail(res, 403, "Live campaign pilot is disabled.");
    return;
  }

  if (
    parsed.data.mode === "telephone_simulation" &&
    !telephoneCampaignsEnabled()
  ) {
    fail(res, 403, "Telephone campaign simulation is disabled.");
    return;
  }

  const scheduledAt = new Date(parsed.data.scheduledAt);

  if (
    !Number.isFinite(scheduledAt.getTime()) ||
    scheduledAt.getTime() <= Date.now()
  ) {
    fail(res, 400, "Scheduled time has already passed. Please select a future date and time (IST).");
    return;
  }

  try {
    const organization = organizationId(res);

    const campaign = await VoiceCampaign.findOne({
      _id: req.params.id,
      organization,
      executionMode: parsed.data.mode,
      status: "draft",
    }).lean();

    if (!campaign) {
      fail(res, 409, "Only draft campaigns can be scheduled.");
      return;
    }

    const agent = await VoiceAgent.exists({
      _id: campaign.voiceAgent,
      organization,
      isActive: true,
    });

    if (!agent) {
      fail(res, 400, "Activate the selected voice agent first.");
      return;
    }

    const recipientCount =
      await VoiceCampaignRecipient.countDocuments({
        organization,
        campaign: campaign._id,
      });

    if (recipientCount === 0) {
      fail(res, 400, "Add campaign recipients before scheduling.");
      return;
    }

    if (recipientCount > 10000) {
      fail(res, 400, "Maximum 10,000 recipients per voice campaign.");
      return;
    }

    const istTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(scheduledAt);

    if (
      istTime < campaign.callingWindowStart ||
      istTime >= campaign.callingWindowEnd
    ) {
      fail(
        res,
        400,
        "Scheduled time must be within the campaign calling window (IST).",
      );
      return;
    }

    if (scheduledAt.getTime() <= Date.now()) {
      fail(res, 400, "Scheduled time has already passed. Please select a future date and time (IST).");
      return;
    }

    const updated = await VoiceCampaign.findOneAndUpdate(
      {
        _id: campaign._id,
        organization,
        status: "draft",
        executionMode: parsed.data.mode,
        updatedAt: campaign.updatedAt,
      },
      {
        $set: {
          status: "scheduled",
          scheduledAt,
          timezone: "Asia/Kolkata",
          updatedBy: req.authUser!.id,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).lean();

    if (!updated) {
      fail(res, 409, "Campaign changed. Refresh and try again.");
      return;
    }

    res.json({
      success: true,
      data: {
        campaignId: updated._id,
        status: "scheduled",
        scheduledAt: updated.scheduledAt,
        timezone: "Asia/Kolkata",
        totalRecipients: recipientCount,
        mode: parsed.data.mode,
        liveCallingEnabled: false,
      },
    });
  } catch (error) {
    console.error("[VOICE CAMPAIGN] Scheduling failed", {
      error: error instanceof Error
        ? error.name
        : "Unknown error",
    });

    fail(res, 500, "Unable to schedule voice campaign.");
  }
}

async function cancelVoiceCampaignSchedule(
  req: Request,
  res: Response,
) {
  if (!validId(req.params.id)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  const parsed = cancelVoiceScheduleSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Schedule cancellation confirmation required.");
    return;
  }

  try {
    const organization = organizationId(res);

    const campaign = await VoiceCampaign.findOneAndUpdate(
      {
        _id: req.params.id,
        organization,
        executionMode: {
          $in: ["dry_run", "telephone_simulation", "telephone_live"],
        },
        status: "scheduled",
      },
      {
        $set: {
          status: "draft",
          scheduledAt: null,
          updatedBy: req.authUser!.id,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).lean();

    if (!campaign) {
      fail(
        res,
        409,
        "Scheduled campaign unavailable or execution already started.",
      );
      return;
    }

    res.json({
      success: true,
      data: {
        campaignId: campaign._id,
        status: "draft",
        scheduledAt: null,
        liveCallingEnabled: false,
      },
    });
  } catch {
    fail(res, 500, "Unable to cancel campaign schedule.");
  }
}

const campaignControlSchema = z.object({
  confirmed: z.literal(true),
}).strict();

async function handleVoiceCampaignControl(
  req: Request,
  res: Response,
) {
  const campaignId = String(req.params.id || "");

  if (!validId(campaignId)) {
    fail(res, 400, "Invalid campaign ID.");
    return;
  }

  const parsed = campaignControlSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Campaign action must be confirmed.");
    return;
  }

  const action = req.path.split("/").pop();

  if (
    action !== "pause" &&
    action !== "resume" &&
    action !== "cancel"
  ) {
    fail(res, 400, "Invalid campaign action.");
    return;
  }

  try {
    const result = await controlVoiceCampaign({
      allowLive: req.authUser?.role === "super-admin",
      organization: organizationId(res),
      campaignId,
      actorId: req.authUser!.id,
      action: action as VoiceCampaignControlAction,
    });

    res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    if (error instanceof VoiceCampaignExecutionError) {
      fail(res, error.statusCode, error.message);
      return;
    }

    console.error("[VOICE CAMPAIGN CONTROL] Failed", {
      campaignId,
      action,
      error: error instanceof Error
        ? error.name
        : "Unknown error",
    });

    fail(res, 500, "Unable to update campaign execution.");
  }
}

async function listAllAdminCampaigns(req: Request, res: Response) {
  const page = req.query.page ?? "1";

  if (
    typeof page !== "string" ||
    !/^[1-9][0-9]{0,3}$/.test(page)
  ) {
    fail(res, 400, "Invalid page number.");
    return;
  }

  try {
    const [campaigns, total] = await Promise.all([
      VoiceCampaign.find({})
        .populate("voiceAgent", "name language purpose isActive")
        .sort({ createdAt: -1, _id: -1 })
        .skip((Number(page) - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      VoiceCampaign.countDocuments({}),
    ]);

    const organizationIds = [
      ...new Set(campaigns.map(item => item.organization.toString())),
    ];

    const [organizations, recipientCounts] = await Promise.all([
      Organization.find({
        _id: { $in: organizationIds },
      }).select("name slug status").lean(),

      VoiceCampaignRecipient.aggregate([
        {
          $match: {
            $or: campaigns.length
              ? campaigns.map(item => ({
                  organization: item.organization,
                  campaign: item._id,
                }))
              : [{ _id: { $exists: false } }],
          },
        },
        {
          $group: {
            _id: "$campaign",
            totalRecipients: { $sum: 1 },
          },
        },
      ]),
    ]);

    const organizationMap = new Map(
      organizations.map(item => [item._id.toString(), item])
    );

    const countMap = new Map<string, number>(
      recipientCounts.map(item => [
        item._id.toString(),
        item.totalRecipients,
      ])
    );

    const campaignsWithCounts = campaigns.map(campaign => {
      const organization = organizationMap.get(
        campaign.organization.toString()
      );

      return {
        ...campaign,
        organizationName: organization?.name ?? "Unknown organization",
        organizationStatus: organization?.status ?? "unavailable",
        totalRecipients: countMap.get(campaign._id.toString()) ?? 0,
      };
    });

    res.json({
      success: true,
      data: {
        campaigns: campaignsWithCounts,
        total,
        page: Number(page),
        pageSize: PAGE_SIZE,
        canManage: true,
        telephoneSimulationEnabled: telephoneCampaignsEnabled(),
        liveCallingEnabled: liveCampaignsEnabled(req),
      },
    });
  } catch {
    fail(res, 500, "Unable to load all voice campaigns.");
  }
}

router.get(
  "/admin/all",
  requireSuperAdmin,
  listAllAdminCampaigns
);

// Super Admin routes: explicit organization scope.
const admin = [
  requireSuperAdmin,
  requireAdminOrganization,
];

router.post("/admin/:organizationId/:id/schedule", ...admin, requireManager, scheduleVoiceCampaign);
router.post("/admin/:organizationId/:id/cancel-schedule", ...admin, requireManager, cancelVoiceCampaignSchedule);
router.post("/admin/:organizationId/:id/pause", ...admin, requireManager, handleVoiceCampaignControl);
router.post("/admin/:organizationId/:id/resume", ...admin, requireManager, handleVoiceCampaignControl);
router.post("/admin/:organizationId/:id/cancel", ...admin, requireManager, handleVoiceCampaignControl);
router.post("/admin/:organizationId/:id/start", ...admin, requireManager, startVoiceCampaign);
router.post("/admin/:organizationId/:id/retrigger", ...admin, requireManager, startVoiceCampaign);
router.get("/admin/:organizationId/:id/runs", ...admin, listVoiceCampaignRuns);
router.get("/admin/:organizationId/:id/runs/:runId", ...admin, getVoiceCampaignRun);
router.get("/admin/:organizationId/:id/runs/:runId/recipients", ...admin, listVoiceRunRecipients);
router.get("/admin/:organizationId/contacts", ...admin, listAvailableContacts);
router.get("/admin/:organizationId/:id/recipients", ...admin, listVoiceRecipients);
router.post("/admin/:organizationId/:id/recipients", ...admin, requireManager, addVoiceRecipients);
router.delete("/admin/:organizationId/:id/recipients/:recipientId", ...admin, requireManager, removeVoiceRecipient);
router.get("/admin/:organizationId", ...admin, listCampaigns);
router.post("/admin/:organizationId", ...admin, requireManager, createCampaign);
router.get("/admin/:organizationId/:id", ...admin, getCampaign);
router.patch("/admin/:organizationId/:id", ...admin, requireManager, updateCampaign);
router.delete("/admin/:organizationId/:id", ...admin, requireManager, deleteCampaign);

// Organization user routes: authenticated tenant scope.
router.post("/:id/schedule", requireOrganization, requireManager, scheduleVoiceCampaign);
router.post("/:id/cancel-schedule", requireOrganization, requireManager, cancelVoiceCampaignSchedule);
router.post("/:id/pause", requireOrganization, requireManager, handleVoiceCampaignControl);
router.post("/:id/resume", requireOrganization, requireManager, handleVoiceCampaignControl);
router.post("/:id/cancel", requireOrganization, requireManager, handleVoiceCampaignControl);
router.post("/:id/start", requireOrganization, requireManager, startVoiceCampaign);
router.post("/:id/retrigger", requireOrganization, requireManager, startVoiceCampaign);
router.get("/:id/runs", requireOrganization, listVoiceCampaignRuns);
router.get("/:id/runs/:runId", requireOrganization, getVoiceCampaignRun);
router.get("/:id/runs/:runId/recipients", requireOrganization, listVoiceRunRecipients);
router.get("/contacts", requireOrganization, listAvailableContacts);
router.get("/:id/recipients", requireOrganization, listVoiceRecipients);
router.post("/:id/recipients", requireOrganization, requireManager, addVoiceRecipients);
router.delete("/:id/recipients/:recipientId", requireOrganization, requireManager, removeVoiceRecipient);
router.get("/", requireOrganization, listCampaigns);
router.post("/", requireOrganization, requireManager, createCampaign);
router.get("/:id", requireOrganization, getCampaign);
router.patch("/:id", requireOrganization, requireManager, updateCampaign);
router.delete("/:id", requireOrganization, requireManager, deleteCampaign);

export default router;
