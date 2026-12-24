import rateLimit from "express-rate-limit";
import { createHash } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware.js";

import { Organization } from "../models/Organization.js";
import { VoiceAgent } from "../models/VoiceAgent.js";
import VoiceConversation from "../models/VoiceConversation.js";
import VoiceCall from "../models/VoiceCall.js";
import VoiceCallEvent from "../models/VoiceCallEvent.js";

import {
  createMockVoiceCall,
  synchronizeMockVoiceCall,
} from "../services/telephony/voiceCallLifecycleService.js";

import {
  getTelephonyConfig,
  listTelephonyProviders,
} from "../services/telephony/telephonyRegistry.js";

const router = Router();

const PAGE_SIZE = 25;

const createCallLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) =>
    "voice-call-create:" + req.authUser!.id,
  message: {
    success: false,
    message: "Maximum 5 test calls per minute. Please wait.",
  },
});

const updateCallLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) =>
    "voice-call-update:" + req.authUser!.id,
  message: {
    success: false,
    message: "Too many call status requests. Please wait.",
  },
});

const idSchema = z.string().regex(/^[a-f0-9]{24}$/i);

const createSchema = z.object({
  voiceAgentId: idSchema,
  idempotencyKey: z.string().uuid(),
  confirmed: z.literal(true),
}).strict();

const endSchema = z.object({
  confirmed: z.literal(true),
}).strict();

function fail(
  res: Response,
  status: number,
  message: string
) {
  res.status(status).json({
    success: false,
    message,
  });
}

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.use(authenticateUser);
router.use(requireSuperAdmin);

async function listAllAdminCalls(req: Request, res: Response) {
  const rawPage = req.query.page ?? "1";
  const rawStatus = req.query.status ?? "all";

  const allowedStatuses = [
    "all",
    "queued",
    "initiated",
    "ringing",
    "in-progress",
    "completed",
    "busy",
    "no-answer",
    "failed",
    "cancelled",
  ];

  if (
    typeof rawPage !== "string" ||
    !/^[1-9][0-9]{0,3}$/.test(rawPage)
  ) {
    fail(res, 400, "Invalid page number.");
    return;
  }

  if (
    typeof rawStatus !== "string" ||
    !allowedStatuses.includes(rawStatus)
  ) {
    fail(res, 400, "Invalid call status.");
    return;
  }

  const page = Number(rawPage);

  try {
    const baseFilter = {
      telephonyProvider: "mock",
      simulated: true,
    };

    const filter = {
      ...baseFilter,
      ...(rawStatus !== "all"
        ? { status: rawStatus }
        : {}),
    };

    const [calls, total, grouped] = await Promise.all([
      VoiceCall.find(filter)
        .populate("voiceAgent", "name language")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      VoiceCall.countDocuments(filter),

      VoiceCall.aggregate([
        {
          $match: {
            telephonyProvider: "mock",
            simulated: true,
          },
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            durationSeconds: {
              $sum: { $ifNull: ["$durationSeconds", 0] },
            },
            billableSeconds: {
              $sum: { $ifNull: ["$billableSeconds", 0] },
            },
          },
        },
      ]),
    ]);

    const organizationIds = [
      ...new Set(calls.map(call => String(call.organization))),
    ];

    const organizations = await Organization.find({
      _id: { $in: organizationIds },
    }).select("_id name status").lean();

    const organizationMap = new Map(
      organizations.map(item => [String(item._id), item])
    );

    const results = calls.map(call => {
      const organization = organizationMap.get(
        String(call.organization)
      );

      return {
        ...call,
        organizationName: organization?.name || "Unknown organization",
        organizationStatus: organization?.status || "unavailable",
      };
    });

    const counts: Record<string, number> = {};

    for (const status of allowedStatuses) {
      if (status !== "all") counts[status] = 0;
    }

    let totalCalls = 0;
    let totalDurationSeconds = 0;
    let totalBillableSeconds = 0;

    for (const item of grouped) {
      counts[item._id] = item.count;
      totalCalls += item.count;
      totalDurationSeconds += item.durationSeconds;
      totalBillableSeconds += item.billableSeconds;
    }

    const statistics = {
      totalCalls,
      activeCalls:
        counts.queued +
        counts.initiated +
        counts.ringing +
        counts["in-progress"],
      completedCalls: counts.completed,
      failedCalls: counts.failed,
      cancelledCalls: counts.cancelled,
      busyCalls: counts.busy,
      noAnswerCalls: counts["no-answer"],
      totalDurationSeconds,
      totalBillableSeconds,
      actualCalls: 0,
      statusCounts: counts,
    };

    res.json({
      success: true,
      data: {
        calls: results,
        total,
        page,
        pageSize: PAGE_SIZE,
        status: rawStatus,
        statistics,
        liveCallingEnabled: false,
      },
    });
  } catch {
    fail(res, 500, "Unable to load mock calls.");
  }
}

router.get("/admin/all", listAllAdminCalls);

router.use("/admin/:organizationId", async (req, res, next) => {
  const parsed = idSchema.safeParse(req.params.organizationId);

  if (!parsed.success) {
    fail(res, 400, "Invalid organization ID.");
    return;
  }

  try {
    const active = await Organization.exists({
      _id: parsed.data,
      status: "active",
    });

    if (!active) {
      fail(res, 404, "Active organization not found.");
      return;
    }

    res.locals.organizationId = parsed.data;
    next();
  } catch {
    fail(res, 500, "Unable to verify organization.");
  }
});

router.use((req, res, next) => {
  if (
    req.method !== "GET" &&
    (
      !req.is("application/json") ||
      req.get("Sec-Fetch-Site") === "cross-site"
    )
  ) {
    fail(res, 400, "A same-origin JSON request is required.");
    return;
  }

  next();
});

function organizationId(res: Response): string {
  return res.locals.organizationId;
}

function mockFilter(res: Response) {
  return {
    organization: organizationId(res),
    telephonyProvider: "mock",
    simulated: true,
  };
}

router.get("/admin/:organizationId/config", (_req, res) => {
  res.json({
    success: true,
    data: {
      ...getTelephonyConfig(),
      liveCallingEnabled: false,
      providers: listTelephonyProviders().filter(
        provider => provider.capabilities.simulated
      ),
    },
  });
});

router.post("/admin/:organizationId/test", createCallLimiter, async (req, res) => {
  const parsed = createSchema.safeParse(req.body);

  if (!parsed.success) {
    fail(res, 400, "Invalid mock call request.");
    return;
  }

  if (!getTelephonyConfig().enabled) {
    fail(res, 403, "Telephony testing is disabled.");
    return;
  }

  const organization = organizationId(res);
  const actor = req.authUser!.id;
  const { voiceAgentId, idempotencyKey } = parsed.data;

  try {
    const agent = await VoiceAgent.findOne({
      _id: voiceAgentId,
      organization,
      isActive: true,
    });

    if (!agent) {
      fail(res, 404, "Active voice agent not found.");
      return;
    }

    const existing = await VoiceCall.findOne({
      ...mockFilter(res),
      idempotencyKey,
    });

    if (
      existing &&
      (
        existing.voiceAgent.toString() !== voiceAgentId ||
        existing.createdBy.toString() !== actor
      )
    ) {
      fail(res, 409, "Conflicting test request.");
      return;
    }

    const conversationId =
      existing?.conversation?.toString() ||
      createHash("sha256")
        .update(JSON.stringify([
          "mock-voice-test",
          organization,
          idempotencyKey,
        ]))
        .digest("hex")
        .slice(0, 24);

    let conversation;

    try {
      conversation = await VoiceConversation.findOneAndUpdate(
        {
          _id: conversationId,
          organization,
        },
        {
          $setOnInsert: {
            organization,
            voiceAgent: agent._id,
            provider: "gemini",
            channel: "phone",
            direction: "outbound",
            language: agent.language,
            status: "initiated",
            analysisStatus: "skipped",
            summary: "Simulated telephone test. No actual call.",
            createdBy: new Types.ObjectId(actor),
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) {
        throw error;
      }

      conversation = await VoiceConversation.findOne({
        _id: conversationId,
        organization,
      });
    }

    if (
      !conversation ||
      conversation.voiceAgent.toString() !==
        agent._id.toString() ||
      conversation.createdBy.toString() !== actor ||
      conversation.channel !== "phone" ||
      conversation.direction !== "outbound"
    ) {
      fail(res, 409, "Conflicting conversation request.");
      return;
    }

    const call = await createMockVoiceCall({
      organizationId: organization,
      voiceAgentId,
      conversationId,
      actorId: actor,
      to: "+12025550100",
      idempotencyKey,
      maxDurationSeconds: 180,
    });

    res.status(existing ? 200 : 201).json({
      success: true,
      data: call,
    });
  } catch {
    fail(res, 500, "Unable to create mock call.");
  }
});

router.get("/admin/:organizationId", async (req, res) => {
  const rawPage = req.query.page ?? "1";
  const rawStatus = req.query.status ?? "all";

  const allowedStatuses = [
    "all",
    "queued",
    "initiated",
    "ringing",
    "in-progress",
    "completed",
    "busy",
    "no-answer",
    "failed",
    "cancelled",
  ];

  if (
    typeof rawPage !== "string" ||
    !/^[1-9][0-9]{0,3}$/.test(rawPage)
  ) {
    fail(res, 400, "Invalid page number.");
    return;
  }

  if (
    typeof rawStatus !== "string" ||
    !allowedStatuses.includes(rawStatus)
  ) {
    fail(res, 400, "Invalid call status.");
    return;
  }

  const page = Number(rawPage);

  try {
    const baseFilter = mockFilter(res);

    const filter = {
      ...baseFilter,
      ...(rawStatus !== "all"
        ? { status: rawStatus }
        : {}),
    };

    const [calls, total, grouped] = await Promise.all([
      VoiceCall.find(filter)
        .populate("voiceAgent", "name language")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      VoiceCall.countDocuments(filter),

      VoiceCall.aggregate([
        {
          $match: {
            organization: new Types.ObjectId(
              organizationId(res)
            ),
            telephonyProvider: "mock",
            simulated: true,
          },
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            durationSeconds: {
              $sum: { $ifNull: ["$durationSeconds", 0] },
            },
            billableSeconds: {
              $sum: { $ifNull: ["$billableSeconds", 0] },
            },
          },
        },
      ]),
    ]);

    const counts: Record<string, number> = {};

    for (const status of allowedStatuses) {
      if (status !== "all") counts[status] = 0;
    }

    let totalCalls = 0;
    let totalDurationSeconds = 0;
    let totalBillableSeconds = 0;

    for (const item of grouped) {
      counts[item._id] = item.count;
      totalCalls += item.count;
      totalDurationSeconds += item.durationSeconds;
      totalBillableSeconds += item.billableSeconds;
    }

    const statistics = {
      totalCalls,
      activeCalls:
        counts.queued +
        counts.initiated +
        counts.ringing +
        counts["in-progress"],
      completedCalls: counts.completed,
      failedCalls: counts.failed,
      cancelledCalls: counts.cancelled,
      busyCalls: counts.busy,
      noAnswerCalls: counts["no-answer"],
      totalDurationSeconds,
      totalBillableSeconds,
      actualCalls: 0,
      statusCounts: counts,
    };

    res.json({
      success: true,
      data: {
        calls,
        total,
        page,
        pageSize: PAGE_SIZE,
        status: rawStatus,
        statistics,
        liveCallingEnabled: false,
      },
    });
  } catch {
    fail(res, 500, "Unable to load mock calls.");
  }
});

router.get("/admin/:organizationId/:callId", async (req, res) => {
  const parsed = idSchema.safeParse(req.params.callId);

  if (!parsed.success) {
    fail(res, 400, "Invalid call ID.");
    return;
  }

  try {
    const call = await VoiceCall.findOne({
      ...mockFilter(res),
      _id: parsed.data,
    }).lean();

    if (!call) {
      fail(res, 404, "Mock call not found.");
      return;
    }

    const events = await VoiceCallEvent.find({
      organization: organizationId(res),
      call: call._id,
      simulated: true,
    })
      .sort({ occurredAt: 1, _id: 1 })
      .limit(200)
      .lean();

    res.json({
      success: true,
      data: { call, events },
    });
  } catch {
    fail(res, 500, "Unable to load mock call.");
  }
});

async function updateCall(
  req: Request,
  res: Response,
  endCall: boolean
) {
  const parsed = idSchema.safeParse(req.params.callId);

  if (!parsed.success) {
    fail(res, 400, "Invalid call ID.");
    return;
  }

  if (!endSchema.safeParse(req.body).success) {
    fail(res, 400, "Confirmation is required.");
    return;
  }

  if (!getTelephonyConfig().enabled) {
    fail(res, 403, "Telephony testing is disabled.");
    return;
  }

  try {
    const exists = await VoiceCall.exists({
      ...mockFilter(res),
      _id: parsed.data,
    });

    if (!exists) {
      fail(res, 404, "Mock call not found.");
      return;
    }

    const call = await synchronizeMockVoiceCall(
      organizationId(res),
      parsed.data,
      endCall
    );

    res.json({
      success: true,
      data: call,
    });
  } catch {
    fail(res, 500, "Unable to update mock call.");
  }
}

router.post(
  "/admin/:organizationId/:callId/sync",
  updateCallLimiter,
  (req, res) => updateCall(req, res, false)
);

router.post(
  "/admin/:organizationId/:callId/end",
  updateCallLimiter,
  (req, res) => updateCall(req, res, true)
);

export default router;
