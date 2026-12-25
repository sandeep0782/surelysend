import {
  plivoCallScope,
  canSpeakOnPlivoCampaignCall,
} from "../services/telephony/plivoCampaignAuthorization.js";

import { randomBytes, createHash } from "node:crypto";
import {
  plivoStreamingEnabled,
} from "../services/telephony/plivoGeminiBridge.js";

import { Router, urlencoded } from "express";
import VoiceCall from "../models/VoiceCall.js";
import { processVoiceConversation } from "../services/voiceConversationProcessor.js";

import {
  verifyPlivoSignature,
} from "../services/telephony/plivoSignatureService.js";

import {
  processPlivoWebhookEvent,
} from "../services/telephony/plivoWebhookEventService.js";

import {
  isTerminalCallStatus,
  type TelephonyCallStatus,
} from "../services/telephony/telephonyTypes.js";

const router = Router();

router.use(urlencoded({
  extended: false,
  limit: "32kb",
  parameterLimit: 100,
}));

const hangupStatuses: Record<string, TelephonyCallStatus> = {
  completed: "completed",
  busy: "busy",
  "no-answer": "no-answer",
  cancel: "cancelled",
  cancelled: "cancelled",
  timeout: "failed",
  failed: "failed",
};

function normalizeNumber(value: string): string {
  return value.replace(/^\+/, "");
}

router.post("/:event", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  const event = req.params.event;

  if (!["ring", "answer", "hangup"].includes(event)) {
    res.sendStatus(404);
    return;
  }

  if (!req.is("application/x-www-form-urlencoded")) {
    res.sendStatus(415);
    return;
  }

  if (
    !req.body ||
    typeof req.body !== "object" ||
    Array.isArray(req.body)
  ) {
    res.sendStatus(400);
    return;
  }

  const valid = verifyPlivoSignature({
    url: "https://surelysend.com" + req.originalUrl,
    method: "POST",
    nonce: req.get("X-Plivo-Signature-V3-Nonce") || "",
    signature: req.get("X-Plivo-Signature-V3") || "",
    params: req.body,
  });

  if (!valid) {
    res.sendStatus(403);
    return;
  }

  const callId = req.query.callId;
  const body = req.body;

  if (
    typeof callId !== "string" ||
    !/^[a-f0-9]{24}$/i.test(callId) ||
    typeof body.CallUUID !== "string" ||
    !body.CallUUID ||
    body.CallUUID.length > 250 ||
    typeof body.From !== "string" ||
    typeof body.To !== "string" ||
    body.Direction !== "outbound"
  ) {
    res.sendStatus(400);
    return;
  }

  try {
    const call = await VoiceCall.findOne({
      _id: callId,
      telephonyProvider: "plivo",
      simulated: false,
      ...plivoCallScope(true),
      dispatchStatus: {
        $in: ["dispatching", "accepted", "uncertain"],
      },
    });

    if (!call) {
      res.sendStatus(404);
      return;
    }

    if (
      normalizeNumber(body.From) !==
        normalizeNumber(call.fromNumber) ||
      normalizeNumber(body.To) !==
        normalizeNumber(call.toNumber) ||
      (
        call.providerCallId &&
        call.providerCallId !== body.CallUUID
      ) ||
      (
        call.providerRequestId &&
        (body.RequestUUID || body.ALegRequestUUID) &&
        call.providerRequestId !==
          (body.RequestUUID || body.ALegRequestUUID)
      )
    ) {
      res.sendStatus(409);
      return;
    }

    let status: TelephonyCallStatus;

    if (event === "ring") {
      status = "ringing";
    } else if (event === "answer") {
      status = "in-progress";
    } else {
      const mapped = Object.hasOwn(
        hangupStatuses,
        body.CallStatus
      )
        ? hangupStatuses[body.CallStatus]
        : undefined;

      if (!mapped) {
        res.sendStatus(422);
        return;
      }

      status = mapped;
    }

    let durationSeconds: number | undefined;

    if (event === "hangup" && body.Duration !== undefined) {
      if (
        typeof body.Duration !== "string" ||
        !/^\d{1,8}$/.test(body.Duration)
      ) {
        res.sendStatus(400);
        return;
      }

      durationSeconds = Number(body.Duration);
    }

    await processPlivoWebhookEvent({
      callId,
      providerCallId: body.CallUUID,
      status,
      durationSeconds,
    });

    if (
      event === "hangup" &&
      status === "completed" &&
      call.conversation
    ) {
      void processVoiceConversation(
        String(call.conversation),
        String(call.organization)
      ).catch(() => {
        console.error("[PLIVO WEBHOOK] Analysis processing failed.");
      });
    }

    if (event === "answer") {
      const current = await VoiceCall.findById(callId);

      const canSpeak =
        current &&
        (
          !current.campaign ||
          await canSpeakOnPlivoCampaignCall({
            organizationId: String(current.organization),
            campaignId: String(current.campaign),
            runId: String(current.run),
            recipientId: String(current.runRecipient),
            contactId: String(current.contact),
            toNumber: current.toNumber,
          })
        ) &&
        !isTerminalCallStatus(current.status) &&
        process.env.VOICE_TELEPHONY_ENABLED === "true" &&
        process.env.VOICE_TELEPHONY_LIVE_ENABLED === "true" &&
        process.env.PLIVO_LIVE_TEST_ENABLED === "true";

      if (canSpeak && plivoStreamingEnabled()) {
        const token = randomBytes(32).toString("hex");

        const authorized = await VoiceCall.findOneAndUpdate(
          {
            _id: callId,
            providerCallId: body.CallUUID,
            status: "in-progress",
            liveTestLock: "plivo-live-test",
            streamTokenHash: "",
            streamConsumedAt: null,
          },
          {
            $set: {
              streamTokenHash: createHash("sha256")
                .update(token)
                .digest("hex"),
              streamTokenExpiresAt: new Date(Date.now() + 30000),
            },
          }
        );

        if (!authorized) {
          res.sendStatus(409);
          return;
        }

        const streamUrl =
          "wss://surelysend.com/api/plivo/audio-stream" +
          "?callId=" + callId + "&amp;token=" + token;

        res.type("application/xml").send(
          '<Response><Stream bidirectional="true" ' +
          'keepCallAlive="true" audioTrack="inbound" ' +
          'streamTimeout="60" ' +
          'contentType="audio/x-mulaw;rate=8000">' +
          streamUrl +
          '</Stream><Hangup/></Response>'
        );

        return;
      }

      res.type("application/xml").send(
        "<Response><Hangup/></Response>"
      );

      return;
    }

    res.status(200).send("OK");
  } catch {
    console.error("[PLIVO WEBHOOK] Processing failed.");
    res.sendStatus(500);
  }
});

export default router;
