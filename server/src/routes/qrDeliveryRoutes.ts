import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { syncQrDeliveryStatus } from "../services/qrDeliveryStatusService";

const router = Router();

router.post("/status", async (req, res) => {
  const expected = process.env.QR_ENGINE_API_KEY;
  const supplied = req.header("x-qr-engine-key");

  if (!expected || !supplied) {
    res.status(401).json({ success: false });
    return;
  }

  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);

  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    res.status(401).json({ success: false });
    return;
  }

  const { sessionId, messageId, status } = req.body ?? {};

  if (
    typeof sessionId !== "string" ||
    typeof messageId !== "string" ||
    !["delivered", "read"].includes(status)
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid delivery event",
    });
    return;
  }

  try {
    const result = await syncQrDeliveryStatus({
      sessionId,
      messageId,
      status,
    });

    res.json({ success: true, ...result });
  } catch (error) {
    console.error("[QR DELIVERY ERROR]", error);
    res.status(500).json({
      success: false,
      message: "Delivery processing failed",
    });
  }
});

export default router;
