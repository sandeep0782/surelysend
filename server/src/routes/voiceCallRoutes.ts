
import {
  dispatchPlivoTestCall,
} from "../services/telephony/plivoCallDispatchService.js";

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

router.get("/admin/live-history-all", (req, res) =>
  listTelephoneHistory(req, res, true)
);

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


function plivoLiveTestEnabled(): boolean {
  return (
    process.env.VOICE_TELEPHONY_ENABLED === "true" &&
    process.env.VOICE_TELEPHONY_LIVE_ENABLED === "true" &&
    process.env.PLIVO_LIVE_TEST_ENABLED === "true"
  );
}

router.get("/admin/:organizationId/live-config", (_req, res) => {
  const destination = process.env.PLIVO_TEST_TO_NUMBER?.trim() || "";
  const caller = process.env.PLIVO_FROM_NUMBER?.trim() || "";

  res.json({
    success: true,
    data: {
      provider: "plivo",
      enabled: plivoLiveTestEnabled(),
      configured:
        /^\+91[0-9]{10}$/.test(destination) &&
        /^\+91[0-9]{10}$/.test(caller),
      destination,
      maxDurationSeconds: 60,
    },
  });
});

router.post(
  "/admin/:organizationId/live-test",
  createCallLimiter,
  async (req, res) => {
    const parsed = createSchema.safeParse(req.body);

    if (!parsed.success) {
      fail(res, 400, "Explicit live call confirmation is required.");
      return;
    }

    if (!plivoLiveTestEnabled()) {
      fail(res, 403, "Live Plivo testing is disabled.");
      return;
    }

    const organization = organizationId(res);
    const actor = req.authUser!.id;
    const { voiceAgentId, idempotencyKey } = parsed.data;

    const destination =
      process.env.PLIVO_TEST_TO_NUMBER?.trim() || "";

    const caller =
      process.env.PLIVO_FROM_NUMBER?.trim() || "";

    if (
      !/^\+91[0-9]{10}$/.test(destination) ||
      !/^\+91[0-9]{10}$/.test(caller)
    ) {
      fail(res, 400, "Authorized test numbers are not configured.");
      return;
    }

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

      const indexes = await VoiceCall.collection.indexes();

      const lockIndex = indexes.find(
        index =>
          index.name === "unique_plivo_live_test_lock" &&
          index.unique === true &&
          index.key.liveTestLock === 1 &&
          Object.keys(index.key).length === 1 &&
          index.partialFilterExpression?.liveTestLock ===
            "plivo-live-test"
      );

      if (!lockIndex) {
        fail(res, 503, "Live call safety index is unavailable.");
        return;
      }

      const existing = await VoiceCall.findOne({
        organization,
        idempotencyKey,
      });

      if (existing) {
        if (
          existing.telephonyProvider !== "plivo" ||
          existing.simulated ||
          String(existing.voiceAgent) !== voiceAgentId ||
          String(existing.createdBy) !== actor ||
          existing.toNumber !== destination ||
          existing.fromNumber !== caller
        ) {
          fail(res, 409, "Conflicting live test request.");
          return;
        }

        res.json({
          success: true,
          data: existing,
        });
        return;
      }

      const active = await VoiceCall.exists({
        liveTestLock: "plivo-live-test",
      });

      if (active) {
        fail(res, 409, "Another live call is active or awaiting reconciliation.");
        return;
      }

      const conversationId = createHash("sha256")
        .update(JSON.stringify([
          "plivo-live-test",
          organization,
          idempotencyKey,
        ]))
        .digest("hex")
        .slice(0, 24);

      const conversation = await VoiceConversation.findOneAndUpdate(
        {
          _id: conversationId,
          organization,
          voiceAgent: agent._id,
          createdBy: new Types.ObjectId(actor),
          channel: "phone",
          direction: "outbound",
          phoneNumber: destination,
        },
        {
          $setOnInsert: {
            organization,
            voiceAgent: agent._id,
            provider: "gemini",
            channel: "phone",
            direction: "outbound",
            phoneNumber: destination,
            language: agent.language,
            status: "initiated",
            analysisStatus: "skipped",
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

      if (!conversation) {
        fail(res, 500, "Unable to create telephone conversation.");
        return;
      }

      const call = await VoiceCall.create({
        organization,
        voiceAgent: agent._id,
        conversation: conversation._id,
        createdBy: new Types.ObjectId(actor),
        telephonyProvider: "plivo",
        aiProvider: "gemini",
        direction: "outbound",
        fromNumber: caller,
        toNumber: destination,
        idempotencyKey,
        simulated: false,
        status: "queued",
        dispatchStatus: "pending",
        maxDurationSeconds: 60,
      });

      const result = await dispatchPlivoTestCall(
        organization,
        String(call._id)
      );

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        fail(res, 409, "Duplicate or conflicting live test request.");
        return;
      }

      fail(
        res,
        409,
        "Live call could not be confirmed. Check call status before retrying."
      );
    }
  }
);

router.get(
  "/admin/:organizationId/live-calls",
  async (_req, res) => {
    try {
      const calls = await VoiceCall.find({
        organization: organizationId(res),
        telephonyProvider: "plivo",
        simulated: false,
      })
        .populate("voiceAgent", "name language")
        .sort({ createdAt: -1 })
        .limit(25)
        .lean();

      res.json({
        success: true,
        data: { calls },
      });
    } catch {
      fail(res, 500, "Unable to load live telephone calls.");
    }
  }
);


const telephoneHistorySchema = z.object({
  voiceAgentId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  status: z.enum([
    "all", "queued", "initiated", "ringing", "in-progress",
    "completed", "busy", "no-answer", "failed", "cancelled",
  ]).default("all"),
  q: z.string().trim().max(100).default(""),
});

async function listTelephoneHistory(
  req: Request,
  res: Response,
  globalAdmin = false
) {
  const parsed = telephoneHistorySchema.safeParse(req.query);

  if (!parsed.success) {
    fail(res, 400, "Invalid history filters.");
    return;
  }

  const { voiceAgentId, page, status, q } = parsed.data;
  const pageSize = 20;

  try {
    if (!globalAdmin && !voiceAgentId) {
      fail(res, 400, "Voice agent is required.");
      return;
    }

    const filter: Record<string, unknown> = {
      telephonyProvider: "plivo",
      simulated: false,
    };

    if (!globalAdmin) {
      filter.organization = new Types.ObjectId(String(organizationId(res)));
    }

    if (voiceAgentId) {
      filter.voiceAgent = new Types.ObjectId(voiceAgentId);
    }

    if (status !== "all") filter.status = status;

    const search = q
      ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
      : null;

    const results = await VoiceCall.aggregate([
      { $match: filter },
      {
        $lookup: {
          from: Organization.collection.name,
          localField: "organization",
          foreignField: "_id",
          pipeline: [{ $project: { name: 1, status: 1 } }],
          as: "organizationInfo",
        },
      },
      {
        $lookup: {
          from: VoiceAgent.collection.name,
          let: { agentId: "$voiceAgent", orgId: "$organization" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$agentId"] },
                    { $eq: ["$organization", "$$orgId"] },
                  ],
                },
              },
            },
            { $project: { name: 1 } },
          ],
          as: "agentInfo",
        },
      },
      {
        $lookup: {
          from: VoiceConversation.collection.name,
          let: {
            conversationId: "$conversation",
            organizationId: "$organization",
            agentId: "$voiceAgent",
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$conversationId"] },
                    { $eq: ["$organization", "$$organizationId"] },
                    { $eq: ["$voiceAgent", "$$agentId"] },
                    { $eq: ["$channel", "phone"] },
                    { $eq: ["$direction", "outbound"] },
                  ],
                },
              },
            },
            {
              $project: {
                contactName: 1,
                outcome: 1,
                sentiment: 1,
                analysisStatus: 1,
                followUpRequired: 1,
              },
            },
          ],
          as: "conversationInfo",
        },
      },
      {
        $unwind: {
          path: "$conversationInfo",
          preserveNullAndEmptyArrays: true,
        },
      },
      ...(search ? [{
        $match: {
          $or: [
            { toNumber: search },
            { "conversationInfo.contactName": search },
            { "organizationInfo.name": search },
            { "agentInfo.name": search },
          ],
        },
      }] : []),
      {
        $facet: {
          metadata: [{ $count: "total" }],
          statistics: [{
            $group: {
              _id: null,
              totalCalls: { $sum: 1 },
              completedCalls: {
                $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
              },
              activeCalls: {
                $sum: {
                  $cond: [{
                    $in: ["$status", ["queued", "initiated", "ringing", "in-progress"]],
                  }, 1, 0],
                },
              },
              unsuccessfulCalls: {
                $sum: {
                  $cond: [{
                    $in: ["$status", ["failed", "cancelled", "busy", "no-answer"]],
                  }, 1, 0],
                },
              },
              totalDurationSeconds: {
                $sum: { $ifNull: ["$durationSeconds", 0] },
              },
            },
          }],
          calls: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (page - 1) * pageSize },
            { $limit: pageSize },
            {
              $project: {
                toNumber: 1,
                fromNumber: 1,
                status: 1,
                dispatchStatus: 1,
                durationSeconds: 1,
                billableSeconds: 1,
                createdAt: 1,
                endedAt: 1,
                campaign: 1,
                currency: 1,
                conversationInfo: 1,
                organization: 1,
                voiceAgent: 1,
                organizationName: { $arrayElemAt: ["$organizationInfo.name", 0] },
                organizationStatus: { $arrayElemAt: ["$organizationInfo.status", 0] },
                voiceAgentName: { $arrayElemAt: ["$agentInfo.name", 0] },
                billingStatus: 1,
                billingReconciledAt: 1,
                billingCost: {
                  $convert: {
                    input: "$providerCost",
                    to: "string",
                    onError: null,
                    onNull: null,
                  },
                },
              },
            },
          ],
        },
      },
    ]);

    const result = results[0];

    res.json({
      success: true,
      data: {
        calls: result?.calls || [],
        total: result?.metadata?.[0]?.total || 0,
        page,
        pageSize,
        statistics: result?.statistics?.[0] || {
          totalCalls: 0,
          completedCalls: 0,
          activeCalls: 0,
          unsuccessfulCalls: 0,
          totalDurationSeconds: 0,
        },
      },
    });
  } catch {
    fail(res, 500, "Unable to load telephone history.");
  }
}

router.get("/admin/:organizationId/live-history", (req, res) =>
  listTelephoneHistory(req, res)
);

router.get(
  "/admin/:organizationId/live-history/:callId",
  async (req, res) => {
    const callId = req.params.callId;
    const voiceAgentId = req.query.voiceAgentId;

    if (
      typeof callId !== "string" ||
      !/^[a-f0-9]{24}$/i.test(callId) ||
      typeof voiceAgentId !== "string" ||
      !/^[a-f0-9]{24}$/i.test(voiceAgentId)
    ) {
      fail(res, 400, "Invalid call reference.");
      return;
    }

    try {
      const organization = organizationId(res);

      const call = await VoiceCall.findOne({
        _id: callId,
        organization,
        voiceAgent: voiceAgentId,
        telephonyProvider: "plivo",
        simulated: false,
      }).select(
        "toNumber fromNumber status dispatchStatus durationSeconds billableSeconds providerCost currency billingStatus billingReconciledAt createdAt endedAt campaign conversation errorMessage"
      ).lean();

      if (!call) {
        fail(res, 404, "Telephone call not found.");
        return;
      }

      const conversation = call.conversation
        ? await VoiceConversation.findOne({
            _id: call.conversation,
            organization,
            voiceAgent: voiceAgentId,
            channel: "phone",
            direction: "outbound",
          }).select(
            "contactName phoneNumber status messages summary outcome sentiment followUpRequired followUpReason keyPoints analysisStatus analysisModel analyzedAt durationSeconds"
          ).lean()
        : null;

      res.json({
        success: true,
        data: {
          call: {
            ...call,
            billingCost: call.providerCost == null
              ? null
              : String(call.providerCost),
          },
          conversation,
        },
      });
    } catch {
      fail(res, 500, "Unable to load telephone call details.");
    }
  }
);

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
