import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

import WhatsAppQrConnection from "../models/WhatsAppQrConnection.js";

import {
  processCommunicationOptOutReply,
} from "../services/communicationPreferenceService.js";

const router = Router();

const schema = z.object({
  sessionId: z.string().regex(
    /^qr-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  ),
  phoneNumber: z.string().regex(
    /^[1-9]\d{7,14}$/
  ),
  messageId: z.string().min(1).max(200),
  reply: z.string().min(1).max(10000),
}).strict();

function validEngineKey(provided?: string) {
  const expected = process.env.QR_ENGINE_API_KEY;

  if (!expected || !provided) return false;

  const a = Buffer.from(expected);
  const b = Buffer.from(provided);

  return a.length === b.length &&
    timingSafeEqual(a, b);
}

router.post("/incoming", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (!validEngineKey(req.get("x-qr-engine-key"))) {
    res.status(403).json({
      success: false,
      message: "Access denied.",
    });
    return;
  }

  if (!req.is("application/json")) {
    res.status(400).json({
      success: false,
      message: "JSON request required.",
    });
    return;
  }

  const parsed = schema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid incoming message.",
    });
    return;
  }

  try {
    const data = parsed.data;

    // Organization is resolved from the registered QR session.
    // It is never accepted from the incoming payload.
    const connection = await WhatsAppQrConnection.findOne({
      sessionKey: data.sessionId,
    }).select("organization isActive").lean();

    if (!connection) {
      res.status(404).json({
        success: false,
        message: "QR session not found.",
      });
      return;
    }

    // Previously received unsubscribe requests must still
    // be honored if a registered connection was disabled
    // while the callback was waiting for a retry.
    const result = await processCommunicationOptOutReply({
      organizationId: String(connection.organization),
      channel: "whatsapp",
      address: data.phoneNumber,
      messageId:
        "qr:" + data.sessionId + ":" + data.messageId,
      reply: data.reply,
    });

    res.json({
      success: true,
      action: result.action,
    });
  } catch {
    console.error(
      "[QR PREFERENCE CALLBACK] Processing failed."
    );

    res.status(500).json({
      success: false,
      message: "Unable to process incoming message.",
    });
  }
});

export default router;
