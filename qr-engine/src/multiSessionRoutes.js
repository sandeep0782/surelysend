const express = require("express");

const {
  createSession,
  getSession,
  getSessionQr,
  sendSessionMessage,
  sendSessionImage,
  sendSessionProductPreview,
} = require("./sessionManager");

const router = express.Router();

router.post("/:sessionId/start", (req, res) => {
  try {
    const session = createSession(req.params.sessionId);

    res.status(202).json({
      success: true,
      session,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

router.get("/:sessionId", (req, res) => {
  try {
    const session = getSession(req.params.sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Session not found",
      });
    }

    res.json({
      success: true,
      session,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

router.get("/:sessionId/qr", (req, res) => {
  try {
    const qr = getSessionQr(req.params.sessionId);

    if (!qr) {
      return res.status(404).json({
        success: false,
        message: "QR code not available",
      });
    }

    res.json({
      success: true,
      qr,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});


router.post("/:sessionId/send", express.json({ limit: "16kb" }), async (req, res) => {
  try {
    const { phoneNumber, text } = req.body || {};

    const result = await sendSessionMessage(
      req.params.sessionId,
      phoneNumber,
      text
    );

    res.json({ success: true, message: result });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});



router.post("/:sessionId/send-image", express.json({ limit: "20kb" }), async (req, res) => {
  try {
    const { phoneNumber, imageUrl, caption = "" } = req.body || {};

    if (
      typeof phoneNumber !== "string" ||
      !/^[1-9][0-9]{7,14}$/.test(phoneNumber)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid international phone number required",
      });
    }

    if (typeof imageUrl !== "string" || imageUrl.length > 2048) {
      return res.status(400).json({
        success: false,
        message: "Valid image URL required",
      });
    }

    if (typeof caption !== "string" || caption.length > 4096) {
      return res.status(400).json({
        success: false,
        message: "Invalid caption",
      });
    }

    const result = await sendSessionImage(
      req.params.sessionId,
      phoneNumber,
      imageUrl,
      caption
    );

    return res.json({ success: true, message: result });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});


router.post("/:sessionId/send-product-preview", express.json({ limit: "20kb" }), async (req, res) => {
  try {
    const {
      phoneNumber,
      productUrl,
      text = "",
      imageUrl = "",
    } = req.body || {};

    if (
      typeof phoneNumber !== "string" ||
      !/^[1-9][0-9]{7,14}$/.test(phoneNumber)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid international phone number required",
      });
    }

    if (typeof productUrl !== "string" || productUrl.length > 2048) {
      return res.status(400).json({
        success: false,
        message: "Valid product URL required",
      });
    }

    if (typeof text !== "string" || text.length > 4096 ||
        typeof imageUrl !== "string" || imageUrl.length > 2048) {
      return res.status(400).json({
        success: false,
        message: "Invalid preview content",
      });
    }

    const result = await sendSessionProductPreview(
      req.params.sessionId,
      phoneNumber,
      productUrl,
      text,
      imageUrl
    );

    return res.json({ success: true, message: result });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;
