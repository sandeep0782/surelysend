import { createGeminiLiveSession } from "../services/voiceGeminiLiveService.js";
import VoiceConversation from "../models/VoiceConversation.js";
import { processVoiceConversation } from "../services/voiceConversationProcessor.js";
import { generateGeminiVoiceReply } from "../services/voiceGeminiService.js";
import { createVoiceTestSession } from "../services/voiceRealtimeService.js";
import OpenAI from "openai";
import { Router, type Request, type Response, type NextFunction } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import { authenticateUser, requireSuperAdmin } from "../middleware/authMiddleware.js";
import { Organization } from "../models/Organization.js";
import { VoiceAgent, VOICE_LANGUAGES, VOICE_PURPOSES } from "../models/VoiceAgent.js";

const router = Router();
const PAGE_SIZE = 25;
const PUBLIC_FIELDS = "_id name language purpose openingMessage instructions isActive createdAt updatedAt";

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  language: z.enum(VOICE_LANGUAGES),
  purpose: z.enum(VOICE_PURPOSES),
  openingMessage: z.string().trim().min(1).max(1000),
  instructions: z.string().trim().min(1).max(6000),
}).strict();

const updateSchema = createSchema.extend({ isActive: z.boolean() }).partial().strict()
  .refine((data) => Object.keys(data).length > 0, "At least one field is required.");

function errorResponse(res: Response, status: number, message: string) {
  res.status(status).json({ success: false, message });
}

function allowedToManage(req: Request): boolean {
  return req.authUser?.role === "organization-admin" || req.authUser?.role === "campaign-manager" || req.authUser?.role === "super-admin";
}

function scopedOrganization(res: Response): Types.ObjectId {
  // Assigned only by authenticated organization scope middleware.
  const id: unknown = res.locals.voiceOrganizationId;
  if (!validId(id)) throw new Error("Voice agent organization scope is missing.");
  return new Types.ObjectId(id);
}

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
}

async function requireOrganization(req: Request, res: Response, next: NextFunction) {
  const user = req.authUser;
  if (!user || !validId(user.id) || !validId(user.organizationId)
      || !["organization-admin", "campaign-manager", "viewer"].includes(user.role)) {
    errorResponse(res, 403, "Organization access required.");
    return;
  }
  try {
    const active = await Organization.exists({ _id: user.organizationId, status: "active" });
    if (!active) {
      errorResponse(res, 403, "Organization is inactive or unavailable.");
      return;
    }
    res.locals.voiceOrganizationId = user.organizationId;
    next();
  } catch {
    errorResponse(res, 500, "Unable to verify organization access.");
  }
}

// This middleware is only mounted after requireSuperAdmin. The tenant is
// explicit in the route, not taken from a request body or arbitrary query.
async function requireAdminOrganization(req: Request, res: Response, next: NextFunction) {
  const user = req.authUser;
  if (!user || user.role !== "super-admin" || !validId(user.id)) {
    errorResponse(res, 403, "Super Admin access required.");
    return;
  }
  const id = req.params.organizationId;
  if (!validId(id)) {
    errorResponse(res, 400, "Invalid organization ID.");
    return;
  }
  try {
    const active = await Organization.exists({ _id: id, status: "active" });
    if (!active) {
      errorResponse(res, 404, "Active organization not found.");
      return;
    }
    res.locals.voiceOrganizationId = id;
    next();
  } catch {
    errorResponse(res, 500, "Unable to verify organization access.");
  }
}

function requireManager(req: Request, res: Response, next: NextFunction) {
  if (!allowedToManage(req)) {
    errorResponse(res, 403, "Voice agent management permission required.");
    return;
  }
  // Write endpoints accept only JSON, not browser form submissions.
  if (!req.is("application/json") || req.get("Sec-Fetch-Site") === "cross-site") {
    errorResponse(res, 400, "A same-origin JSON request is required.");
    return;
  }
  next();
}

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
router.use(authenticateUser);

async function listAgents(req: Request, res: Response) {
  const page = req.query.page === undefined ? "1" : req.query.page;
  if (typeof page !== "string" || !/^[1-9][0-9]{0,3}$/.test(page)) {
    errorResponse(res, 400, "Invalid page number.");
    return;
  }
  const pageNumber = Number(page);
  try {
    const filter = { organization: scopedOrganization(res) };
    const [agents, total] = await Promise.all([
      VoiceAgent.find(filter).select(PUBLIC_FIELDS)
        .sort({ createdAt: -1, _id: -1 })
        .skip((pageNumber - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      VoiceAgent.countDocuments(filter),
    ]);
    res.json({ success: true, data: { agents, total, page: pageNumber, pageSize: PAGE_SIZE, canManage: allowedToManage(req) } });
  } catch {
    errorResponse(res, 500, "Unable to load voice agents.");
  }
}

async function createAgent(req: Request, res: Response) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    errorResponse(res, 400, "Invalid voice agent fields. Check the required values and lengths.");
    return;
  }
  try {
    const actor = new Types.ObjectId(req.authUser!.id);
    const agent = await VoiceAgent.create({
      ...parsed.data,
      organization: scopedOrganization(res),
      isActive: false,
      createdBy: actor,
      updatedBy: actor,
    });
    res.status(201).json({ success: true, data: { _id: agent._id.toString() } });
  } catch {
    errorResponse(res, 500, "Unable to create voice agent.");
  }
}

async function updateAgent(req: Request, res: Response) {
  if (!validId(req.params.id)) {
    errorResponse(res, 400, "Invalid voice agent ID.");
    return;
  }
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    errorResponse(res, 400, "Invalid voice agent changes.");
    return;
  }
  try {
    const updated = await VoiceAgent.findOneAndUpdate(
      { _id: req.params.id, organization: scopedOrganization(res) },
      { $set: { ...parsed.data, updatedBy: new Types.ObjectId(req.authUser!.id) } },
      { returnDocument: "after", runValidators: true },
    ).select(PUBLIC_FIELDS).lean();
    if (!updated) {
      errorResponse(res, 404, "Voice agent not found.");
      return;
    }
    res.json({ success: true, data: updated });
  } catch {
    errorResponse(res, 500, "Unable to update voice agent.");
  }
}

// Explicit Super Admin scope; all database reads and writes remain restricted
// to the selected organization. Register these before organization routes.

// Local development rate limit: one request per user per 30 seconds.
const voiceTestCooldown = new Map<string, number>();

async function testVoiceAgent(req: Request, res: Response) {
  if (req.get("X-Voice-Test") !== "1") {
    errorResponse(res, 403, "Invalid voice test request.");
    return;
  }

  if (!validId(req.params.id)) {
    errorResponse(res, 400, "Invalid voice agent ID.");
    return;
  }

  if (process.env.VOICE_BROWSER_TEST_ENABLED !== "true") {
    errorResponse(res, 403, "Browser voice testing is disabled.");
    return;
  }

  const userId = req.authUser!.id;
  const now = Date.now();

  for (const [key, expiry] of voiceTestCooldown) {
    if (expiry <= now) voiceTestCooldown.delete(key);
  }

  if ((voiceTestCooldown.get(userId) ?? 0) > now) {
    errorResponse(res, 429, "Please wait 30 seconds before starting another test.");
    return;
  }

  voiceTestCooldown.set(userId, now + 30000);

  try {
    const agent = await VoiceAgent.findOne({
      _id: req.params.id,
      organization: scopedOrganization(res),
    }).lean();

    if (!agent) {
      errorResponse(res, 404, "Voice agent not found.");
      return;
    }

    const session = await createVoiceTestSession(agent, userId);

    res.setHeader("Cache-Control", "no-store");
    res.json({
      success: true,
      data: session,
    });
  } catch (error) {
    if (error instanceof OpenAI.APIError) {
      if (error.code === "insufficient_quota") {
        errorResponse(res, 402, "OpenAI API credits are required.");
        return;
      }

      if (error.status === 429) {
        errorResponse(res, 429, "OpenAI quota or rate limit reached. Check API billing.");
        return;
      }

      if (error.status === 401) {
        errorResponse(res, 502, "OpenAI API authentication failed.");
        return;
      }

      console.error("Voice session provider error", {
        status: error.status,
        code: error.code,
      });
    }

    errorResponse(res, 502, "Unable to initialize the AI voice session.");
  }
}

router.post(
  "/admin/:organizationId/:id/test-session",
  requireSuperAdmin,
  requireAdminOrganization,
  requireManager,
  testVoiceAgent,
);

async function listAllAdminAgents(req: Request, res: Response) {
  const page = req.query.page === undefined ? "1" : req.query.page;

  if (typeof page !== "string" || !/^[1-9][0-9]{0,3}$/.test(page)) {
    errorResponse(res, 400, "Invalid page number.");
    return;
  }

  const pageNumber = Number(page);

  try {
    const [agents, total] = await Promise.all([
      VoiceAgent.find({})
        .select(PUBLIC_FIELDS + " organization")
        .sort({ createdAt: -1, _id: -1 })
        .skip((pageNumber - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      VoiceAgent.countDocuments({}),
    ]);

    const organizationIds = [
      ...new Set(agents.map(agent => String(agent.organization))),
    ];

    const organizations = await Organization.find({
      _id: { $in: organizationIds },
    }).select("_id name slug status").lean();

    const organizationMap = new Map(
      organizations.map(item => [String(item._id), item])
    );

    const results = agents.map(agent => {
      const organization = organizationMap.get(
        String(agent.organization)
      );

      return {
        ...agent,
        organizationName: organization?.name || "Unknown organization",
        organizationStatus: organization?.status || "unavailable",
      };
    });

    res.json({
      success: true,
      data: {
        agents: results,
        total,
        page: pageNumber,
        pageSize: PAGE_SIZE,
        canManage: true,
      },
    });
  } catch {
    errorResponse(res, 500, "Unable to load global voice agents.");
  }
}

router.get(
  "/admin/all",
  requireSuperAdmin,
  listAllAdminAgents
);

router.get("/admin/:organizationId", requireSuperAdmin, requireAdminOrganization, listAgents);
router.post("/admin/:organizationId", requireSuperAdmin, requireAdminOrganization, requireManager, createAgent);
router.patch("/admin/:organizationId/:id", requireSuperAdmin, requireAdminOrganization, requireManager, updateAgent);

// Organization users keep the original endpoints. Their organization is
// derived exclusively from the authenticated session.
router.get("/", requireOrganization, listAgents);
router.post("/", requireOrganization, requireManager, createAgent);
router.patch("/:id", requireOrganization, requireManager, updateAgent);


const geminiChatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({
    role: z.enum(["user", "model"]),
    text: z.string().trim().min(1).max(2000),
  }).strict()).max(20).default([]),
}).strict();

const geminiChatCooldown = new Map<string, number>();
const geminiChatBusy = new Set<string>();

async function testGeminiVoiceAgent(req: Request, res: Response) {
  if (req.get("X-Voice-Test") !== "1") {
    errorResponse(res, 403, "Invalid voice test request.");
    return;
  }

  if (process.env.VOICE_BROWSER_TEST_ENABLED !== "true") {
    errorResponse(res, 403, "Browser voice testing is disabled.");
    return;
  }

  if (!validId(req.params.id)) {
    errorResponse(res, 400, "Invalid voice agent ID.");
    return;
  }

  const parsed = geminiChatSchema.safeParse(req.body);

  if (!parsed.success) {
    errorResponse(res, 400, "Invalid conversation data.");
    return;
  }

  const userId = req.authUser!.id;
  const now = Date.now();

  for (const [key, expiry] of geminiChatCooldown) {
    if (expiry <= now) geminiChatCooldown.delete(key);
  }

  if (
    geminiChatBusy.has(userId) ||
    (geminiChatCooldown.get(userId) ?? 0) > now
  ) {
    errorResponse(res, 429, "Please wait before sending another message.");
    return;
  }

  geminiChatCooldown.set(userId, now + 3000);
  geminiChatBusy.add(userId);

  try {
    const agent = await VoiceAgent.findOne({
      _id: req.params.id,
      organization: scopedOrganization(res),
    }).lean();

    if (!agent) {
      errorResponse(res, 404, "Voice agent not found.");
      return;
    }

    const result = await generateGeminiVoiceReply(
      agent,
      parsed.data.history,
      parsed.data.message,
    );

    res.json({
      success: true,
      data: result,
    });

  } catch (error) {
    const status = (error as { status?: number })?.status;

    if (status === 429) {
      errorResponse(res, 429, "Gemini quota or rate limit reached.");
      return;
    }

    console.error("Gemini voice test failed", { status });

    errorResponse(res, 502, "Unable to generate Gemini voice response.");

  } finally {
    geminiChatBusy.delete(userId);
  }
}

router.post(
  "/admin/:organizationId/:id/test-chat",
  requireSuperAdmin,
  requireAdminOrganization,
  requireManager,
  testGeminiVoiceAgent,
);



const geminiLiveCooldown = new Map<string, number>();
const geminiLiveBusy = new Set<string>();

async function testGeminiLiveAgent(req: Request, res: Response) {
  if (
    process.env.VOICE_BROWSER_TEST_ENABLED !== "true" ||
    process.env.GEMINI_LIVE_ENABLED !== "true"
  ) {
    errorResponse(res, 403, "Gemini Live testing is disabled.");
    return;
  }

  if (req.get("X-Voice-Test") !== "1") {
    errorResponse(res, 403, "Invalid voice test request.");
    return;
  }

  if (!validId(req.params.id)) {
    errorResponse(res, 400, "Invalid voice agent ID.");
    return;
  }

  const userId = req.authUser!.id;
  const now = Date.now();

  for (const [key, expiry] of geminiLiveCooldown) {
    if (expiry <= now) geminiLiveCooldown.delete(key);
  }

  if (
    geminiLiveBusy.has(userId) ||
    (geminiLiveCooldown.get(userId) ?? 0) > now
  ) {
    errorResponse(res, 429, "Please wait before starting another Live session.");
    return;
  }

  geminiLiveBusy.add(userId);
  geminiLiveCooldown.set(userId, now + 30000);

  try {
    const agent = await VoiceAgent.findOne({
      _id: req.params.id,
      organization: scopedOrganization(res),
      isActive: true,
    }).lean();

    if (!agent) {
      errorResponse(res, 404, "Active voice agent not found.");
      return;
    }

    const session = await createGeminiLiveSession(agent);

    geminiLiveCooldown.set(
      userId,
      new Date(session.expiresAt).getTime()
    );

    res.json({
      success: true,
      data: session,
    });
  } catch {
    errorResponse(res, 502, "Unable to initialize Gemini Live session.");
  } finally {
    geminiLiveBusy.delete(userId);
  }
}

router.post(
  "/admin/:organizationId/:id/test-live-session",
  requireSuperAdmin,
  requireAdminOrganization,
  requireManager,
  testGeminiLiveAgent,
);

const conversationStartSchema = z.object({
  voiceAgentId: z.string().regex(/^[a-f0-9]{24}$/i),
  provider: z.enum(["gemini", "openai"]).default("gemini"),
  consent: z.literal(true),
}).strict();

const conversationMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(10000),
}).strict();

const conversationEndSchema = z.object({
  status: z.enum(["completed", "failed", "cancelled"]).default("completed"),
  errorMessage: z.string().max(500).default(""),
}).strict();

function conversationOwnerFilter(req: Request, res: Response) {
  return {
    _id: req.params.conversationId,
    organization: scopedOrganization(res),
    createdBy: new Types.ObjectId(req.authUser!.id),
    channel: "browser",
    direction: "test",
  };
}

async function startVoiceConversation(req: Request, res: Response) {
  if (process.env.VOICE_BROWSER_TEST_ENABLED !== "true") {
    errorResponse(res, 403, "Browser voice testing is disabled.");
    return;
  }

  const parsed = conversationStartSchema.safeParse(req.body);

  if (!parsed.success) {
    errorResponse(res, 400, "Invalid conversation configuration or missing consent.");
    return;
  }

  try {
    const organization = scopedOrganization(res);

    const agent = await VoiceAgent.findOne({
      _id: parsed.data.voiceAgentId,
      organization,
    }).lean();

    if (!agent) {
      errorResponse(res, 404, "Voice agent not found.");
      return;
    }

    const conversation = await VoiceConversation.create({
      organization,
      voiceAgent: agent._id,
      provider: parsed.data.provider,
      model: parsed.data.provider === "gemini"
        ? process.env.GEMINI_VOICE_MODEL || "gemini-3.5-flash-lite"
        : process.env.OPENAI_REALTIME_MODEL || "gpt-realtime-2.1-mini",
      channel: "browser",
      direction: "test",
      language: agent.language,
      status: "in-progress",
      startedAt: new Date(),
      createdBy: new Types.ObjectId(req.authUser!.id),
    });

    res.status(201).json({
      success: true,
      data: {
        _id: conversation._id.toString(),
        startedAt: conversation.startedAt,
      },
    });

  } catch {
    errorResponse(res, 500, "Unable to start conversation.");
  }
}

async function saveVoiceConversationMessage(req: Request, res: Response) {
  if (!validId(req.params.conversationId)) {
    errorResponse(res, 400, "Invalid conversation ID.");
    return;
  }

  const parsed = conversationMessageSchema.safeParse(req.body);

  if (!parsed.success) {
    errorResponse(res, 400, "Invalid conversation message.");
    return;
  }

  try {
    const updated = await VoiceConversation.findOneAndUpdate(
      {
        ...conversationOwnerFilter(req, res),
        status: "in-progress",
        startedAt: { $gte: new Date(Date.now() - 600000) },
        "messages.199": { $exists: false },
      },
      {
        $push: {
          messages: {
            ...parsed.data,
            timestamp: new Date(),
          },
        },
      },
      { runValidators: true, returnDocument: "after" },
    ).select("_id").lean();

    if (!updated) {
      errorResponse(res, 409, "Conversation unavailable, ended or message limit reached.");
      return;
    }

    res.json({ success: true, data: updated });

  } catch {
    errorResponse(res, 500, "Unable to save conversation message.");
  }
}

async function endVoiceConversation(req: Request, res: Response) {
  if (!validId(req.params.conversationId)) {
    errorResponse(res, 400, "Invalid conversation ID.");
    return;
  }

  const parsed = conversationEndSchema.safeParse(req.body);

  if (!parsed.success) {
    errorResponse(res, 400, "Invalid conversation status.");
    return;
  }

  try {
    const filter = conversationOwnerFilter(req, res);

    const conversation = await VoiceConversation.findOne(filter);

    if (!conversation) {
      errorResponse(res, 404, "Conversation not found.");
      return;
    }

    if (conversation.status !== "in-progress") {
      res.json({
        success: true,
        data: {
          _id: conversation._id,
          status: conversation.status,
          durationSeconds: conversation.durationSeconds,
        },
      });
      return;
    }

    const endedAt = new Date();

    const durationSeconds = Math.min(
      300,
      Math.max(
        0,
        Math.round(
          (endedAt.getTime() -
            new Date(conversation.startedAt).getTime()) / 1000
        ),
      ),
    );

    const updated = await VoiceConversation.findOneAndUpdate(
      { ...filter, status: "in-progress" },
      {
        $set: {
          ...parsed.data,
          endedAt,
          durationSeconds,
        },
      },
      { returnDocument: "after", runValidators: true },
    ).select("_id status durationSeconds").lean();

    if (!updated) {
      errorResponse(res, 409, "Conversation already ended.");
      return;
    }

    res.json({ success: true, data: updated });

    if (
      updated.status === "completed" &&
      conversation.provider === "gemini"
    ) {
      const conversationId = updated._id.toString();
      const organizationId = scopedOrganization(res).toString();

      void processVoiceConversation(
        conversationId,
        organizationId,
      ).catch(() => {
        console.error("Voice analysis processing error", {
          conversationId,
        });
      });
    }

  } catch {
    errorResponse(res, 500, "Unable to end conversation.");
  }
}

async function listVoiceConversations(req: Request, res: Response) {
  const page = req.query.page === undefined ? "1" : req.query.page;

  if (typeof page !== "string" || !/^[1-9][0-9]{0,3}$/.test(page)) {
    errorResponse(res, 400, "Invalid page number.");
    return;
  }

  try {
    const filter = {
      organization: scopedOrganization(res),
      direction: "test",
      channel: "browser",
    };

    const pageNumber = Number(page);

    const [conversations, total] = await Promise.all([
      VoiceConversation.find(filter)
        .select("-messages -errorMessage -__v")
        .populate("voiceAgent", "name purpose")
        .sort({ createdAt: -1, _id: -1 })
        .skip((pageNumber - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      VoiceConversation.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        conversations,
        total,
        page: pageNumber,
        pageSize: PAGE_SIZE,
      },
    });

  } catch {
    errorResponse(res, 500, "Unable to load conversations.");
  }
}

async function listAllAdminConversations(req: Request, res: Response) {
  const page = req.query.page === undefined ? "1" : req.query.page;

  if (typeof page !== "string" || !/^[1-9][0-9]{0,3}$/.test(page)) {
    errorResponse(res, 400, "Invalid page number.");
    return;
  }

  try {
    const filter = { direction: "test", channel: "browser" };
    const pageNumber = Number(page);

    const [conversations, total] = await Promise.all([
      VoiceConversation.find(filter)
        .select("-messages -errorMessage -__v")
        .populate("voiceAgent", "name purpose")
        .sort({ createdAt: -1, _id: -1 })
        .skip((pageNumber - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      VoiceConversation.countDocuments(filter),
    ]);

    const organizationIds = [
      ...new Set(conversations.map(item => String(item.organization))),
    ];

    const organizations = await Organization.find({
      _id: { $in: organizationIds },
    }).select("_id name status").lean();

    const organizationMap = new Map(
      organizations.map(item => [String(item._id), item])
    );

    const results = conversations.map(item => {
      const organization = organizationMap.get(
        String(item.organization)
      );

      return {
        ...item,
        organizationName: organization?.name || "Unknown organization",
        organizationStatus: organization?.status || "unavailable",
      };
    });

    res.json({
      success: true,
      data: {
        conversations: results,
        total,
        page: pageNumber,
        pageSize: PAGE_SIZE,
      },
    });

  } catch {
    errorResponse(res, 500, "Unable to load global conversations.");
  }
}

router.get(
  "/admin/all/conversations",
  requireSuperAdmin,
  listAllAdminConversations,
);

async function getVoiceConversation(req: Request, res: Response) {
  if (!validId(req.params.conversationId)) {
    errorResponse(res, 400, "Invalid conversation ID.");
    return;
  }

  try {
    const conversation = await VoiceConversation.findOne({
      _id: req.params.conversationId,
      organization: scopedOrganization(res),
      direction: "test",
      channel: "browser",
    })
      .populate("voiceAgent", "name purpose")
      .select("-__v")
      .lean();

    if (!conversation) {
      errorResponse(res, 404, "Conversation not found.");
      return;
    }

    res.json({ success: true, data: conversation });

  } catch {
    errorResponse(res, 500, "Unable to load conversation.");
  }
}

router.post(
  "/admin/:organizationId/conversations/start",
  requireSuperAdmin,
  requireAdminOrganization,
  requireManager,
  startVoiceConversation,
);

router.post(
  "/admin/:organizationId/conversations/:conversationId/messages",
  requireSuperAdmin,
  requireAdminOrganization,
  requireManager,
  saveVoiceConversationMessage,
);

router.post(
  "/admin/:organizationId/conversations/:conversationId/end",
  requireSuperAdmin,
  requireAdminOrganization,
  requireManager,
  endVoiceConversation,
);

router.get(
  "/admin/:organizationId/conversations",
  requireSuperAdmin,
  requireAdminOrganization,
  listVoiceConversations,
);

router.get(
  "/admin/:organizationId/conversations/:conversationId",
  requireSuperAdmin,
  requireAdminOrganization,
  getVoiceConversation,
);

async function retryVoiceConversationAnalysis(
  req: Request,
  res: Response,
) {
  if (!validId(req.params.conversationId)) {
    errorResponse(res, 400, "Invalid conversation ID.");
    return;
  }

  if (process.env.VOICE_BROWSER_TEST_ENABLED !== "true") {
    errorResponse(res, 403, "Voice browser testing is disabled.");
    return;
  }

  try {
    const organizationId = scopedOrganization(res).toString();

    const conversation = await VoiceConversation.findOne({
      _id: req.params.conversationId,
      organization: organizationId,
      direction: "test",
      channel: "browser",
    }).select(
      "_id provider status analysisStatus analysisAttempts"
    ).lean();

    if (!conversation) {
      errorResponse(res, 404, "Conversation not found.");
      return;
    }

    if (conversation.provider !== "gemini") {
      errorResponse(res, 400,
        "Analysis is available for Gemini conversations only.");
      return;
    }

    if (conversation.status !== "completed") {
      errorResponse(res, 409,
        "Only completed conversations can be analyzed.");
      return;
    }

    if (!["pending", "failed"].includes(
      conversation.analysisStatus || "pending"
    )) {
      errorResponse(res, 409,
        "Conversation analysis is already processed or processing.");
      return;
    }

    if ((conversation.analysisAttempts || 0) >= 3) {
      errorResponse(res, 409,
        "Maximum analysis attempts reached.");
      return;
    }

    const conversationId = conversation._id.toString();

    res.status(202).json({
      success: true,
      data: {
        _id: conversationId,
        message: "Analysis request accepted.",
      },
    });

    void processVoiceConversation(
      conversationId,
      organizationId,
    ).catch(() => {
      console.error("Voice analysis retry error", {
        conversationId,
      });
    });

  } catch {
    if (!res.headersSent) {
      errorResponse(res, 500, "Unable to retry analysis.");
    }
  }
}

router.post(
  "/admin/:organizationId/conversations/:conversationId/retry-analysis",
  requireSuperAdmin,
  requireAdminOrganization,
  requireManager,
  retryVoiceConversationAnalysis,
);

export default router;
