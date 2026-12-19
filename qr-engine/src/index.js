require("dotenv/config");

const express = require("express");
const crypto = require("node:crypto");
const multiSessionRoutes = require("./multiSessionRoutes");
const { destroyAllSessions, restoreSavedSessions } = require("./sessionManager");

const PORT = Number(process.env.QR_ENGINE_PORT || 6002);
const API_KEY = process.env.QR_ENGINE_API_KEY;

if (!API_KEY || API_KEY.length < 32) {
  throw new Error("QR_ENGINE_API_KEY is missing or too short");
}

const app = express();

function authenticate(req, res, next) {
  const supplied = req.get("x-qr-engine-key");

  if (!supplied) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  const expected = Buffer.from(API_KEY);
  const received = Buffer.from(supplied);

  if (
    expected.length !== received.length ||
    !crypto.timingSafeEqual(expected, received)
  ) {
    return res.status(401).json({
      success: false,
      message: "Invalid credentials",
    });
  }

  next();
}

app.disable("x-powered-by");
app.use(authenticate);

app.use("/internal/sessions", multiSessionRoutes);

app.get("/internal/health", (_req, res) => {
  res.json({
    success: true,
    service: "surelysend-qr-engine",
    status: "running",
    provider: "baileys",
  });
});

const server = app.listen(PORT, "127.0.0.1", () => {
  console.log(
    `[QR ENGINE API] Listening on 127.0.0.1:${PORT}`
  );
  console.log("[QR ENGINE] Baileys organization mode enabled");
});

restoreSavedSessions();

let shuttingDown = false;

async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;

  server.close();

  try {
    await destroyAllSessions();
  } catch (error) {
    console.error("[QR ENGINE] Shutdown error:", error);
  }

  process.exit(0);
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
