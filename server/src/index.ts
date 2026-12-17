import metaBusinessPortfolioRoutes from "./routes/metaBusinessPortfolioRoutes.js";
import "dotenv/config";

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import { connectDB } from "./config/db.js";

import organizationRoutes from "./routes/organizationRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import whatsAppAccountRoutes from "./routes/whatsAppAccountRoutes.js";
import whatsAppWebhookRoutes from "./routes/whatsAppWebhookRoutes.js";
import whatsAppMessageRoutes from "./routes/whatsAppMessageRoutes.js";
import campaignRoutes from "./routes/campaignRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import { startCampaignWorker } from "./services/campaignWorker.js";
import metaOnboardingRoutes from "./routes/metaOnboardingRoutes.js";

const app = express();

const PORT = Number(process.env.PORT || 6001);
const HOST = process.env.HOST || "127.0.0.1";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

// ============================================
// MIDDLEWARE
// ============================================

app.use(
  cors({
    origin: [
      FRONTEND_URL,
      "https://organization-exotic-cluster-webpage.trycloudflare.com",
    ],
    credentials: true,
  }),
);

// ============================================
// WHATSAPP WEBHOOK REQUEST LOGGING
// TEMPORARY DEBUGGING
// ============================================

app.use("/api/webhooks/whatsapp", (req, _res, next) => {
  console.log("[WEBHOOK REQUEST]", {
    method: req.method,
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
    hasSignature: Boolean(req.headers["x-hub-signature-256"]),
    contentType: req.headers["content-type"],
  });

  next();
});

// ============================================
// WHATSAPP WEBHOOK ROUTES
// IMPORTANT: RAW BODY BEFORE express.json()
// ============================================

app.use(
  "/api/webhooks/whatsapp",
  express.raw({ type: "application/json" }),
  whatsAppWebhookRoutes,
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// ============================================
// HEALTH CHECK
// ============================================

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "SurelySend API is running",
  });
});

// ============================================
// API ROUTES
// ============================================

app.use("/api/organizations", organizationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/whatsapp-accounts", whatsAppAccountRoutes);
app.use("/api/meta-business-portfolios", metaBusinessPortfolioRoutes);
app.use("/api/whatsapp-messages", whatsAppMessageRoutes);
app.use("/api/campaigns", campaignRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/meta-onboarding", metaOnboardingRoutes);
// ============================================
// 404 HANDLER
// ============================================

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

// ============================================
// START SERVER
// ============================================

async function startServer() {
  try {
    await connectDB();

    // Start background campaign processing.
    startCampaignWorker();

    app.listen(PORT, HOST, () => {
      console.log(`SurelySend API running at http://${HOST}:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
