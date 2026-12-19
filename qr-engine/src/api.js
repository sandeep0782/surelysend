require("dotenv/config");

const express = require("express");
const crypto = require("node:crypto");

const app = express();
const PORT = Number(process.env.QR_ENGINE_PORT || 6002);
const HOST = "127.0.0.1";

const API_KEY = process.env.QR_ENGINE_API_KEY;

if (!API_KEY || API_KEY.length < 32) {
  throw new Error("QR_ENGINE_API_KEY is missing or too short");
}

function authenticate(req, res, next) {
  const supplied = req.get("x-qr-engine-key");

  if (!supplied) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  const expectedBuffer = Buffer.from(API_KEY);
  const suppliedBuffer = Buffer.from(supplied);

  if (
    expectedBuffer.length !== suppliedBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, suppliedBuffer)
  ) {
    return res.status(401).json({
      success: false,
      message: "Invalid credentials",
    });
  }

  next();
}

app.use(authenticate);

app.get("/internal/health", (_req, res) => {
  res.json({
    success: true,
    service: "surelysend-qr-engine",
    status: "running",
  });
});

app.listen(PORT, HOST, () => {
  console.log(
    `[QR ENGINE API] Listening at http://${HOST}:${PORT}`
  );
});
