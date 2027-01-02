import { startCommunicationPreferenceRecoveryWorker } from "./services/communicationPreferenceRecoveryWorker.js";
import { startWhatsAppWebhookRecoveryWorker } from "./services/whatsAppWebhookRecoveryWorker.js";
import emailEngagementPublicRoutes from "./routes/emailEngagementPublicRoutes.js";
import { startEmailMailboxWorker } from "./services/emailMailboxService.js";
import organizationWorkspaceRoutes from "./routes/organizationWorkspaceRoutes.js";
import adminDashboardRoutes from "./routes/adminDashboardRoutes.js";
import qrPreferenceRoutes from "./routes/qrPreferenceRoutes.js";
import marketingProductCollectionRoutes from "./routes/marketingProductCollectionRoutes.js";
import { startProductIntegrationSyncWorker } from "./services/productIntegrationSyncWorker.js";
import productIntegrationRoutes from "./routes/productIntegrationRoutes.js";
import {
  startLiveEmailCampaignWorker,
} from "./services/emailLiveCampaignWorker.js";

import emailUnsubscribeRoutes from "./routes/emailUnsubscribeRoutes.js";

import {
  startEmailCampaignWorker,
} from "./services/emailCampaignWorker.js";

import {
  attachPlivoGeminiBridge,
} from "./services/telephony/plivoGeminiBridge.js";

import organizationInboxRoutes from "./routes/organizationInboxRoutes.js";
import qrDeliveryRoutes from "./routes/qrDeliveryRoutes.js";
import whatsAppQrConnectionRoutes from "./routes/whatsAppQrConnectionRoutes.js";
import qrTestRecipientRoutes from "./routes/qrTestRecipientRoutes.js";
import supportTicketRoutes from "./routes/supportTicketRoutes.js";
import activityLogRoutes from "./routes/activityLogRoutes.js";
import metaBusinessPortfolioRoutes from "./routes/metaBusinessPortfolioRoutes.js";
import "dotenv/config";
import instagramStudioRoutes from "./routes/instagramStudioRoutes.js";
import { startInstagramStudioWorker } from "./services/instagramStudioWorker.js";

import settingsRoutes from "./routes/settingsRoutes.js";
import express from "express";
import { emailMediaRoot } from "./services/emailMediaService.js";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";

import { connectDB } from "./config/db.js";

import organizationRoutes from "./routes/organizationRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import whatsAppAccountRoutes from "./routes/whatsAppAccountRoutes.js";
import metaAppConnectionRoutes from "./routes/metaAppConnectionRoutes.js";
import whatsAppWebhookRoutes from "./routes/whatsAppWebhookRoutes.js";
import whatsAppMessageRoutes from "./routes/whatsAppMessageRoutes.js";
import campaignRoutes from "./routes/campaignRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import organizationDashboardRoutes from "./routes/organizationDashboardRoutes.js";
import organizationCampaignRoutes from "./routes/organizationCampaignRoutes.js";
import { startCampaignWorker } from "./services/campaignWorker.js";
import { startVoiceCampaignWorker } from "./services/voiceCampaignWorker.js";
import { startPlivoBillingWorker } from "./services/telephony/plivoBillingWorker.js";
import metaOnboardingRoutes from "./routes/metaOnboardingRoutes.js";
import voiceAgentRoutes from "./routes/voiceAgentRoutes.js";
import voiceCampaignRoutes from "./routes/voiceCampaignRoutes.js";
import emailCampaignRoutes from "./routes/emailCampaignRoutes.js";
import customerDirectoryRoutes from "./routes/customerDirectoryRoutes.js";
import emailMarketingStrategyRoutes from "./routes/emailMarketingStrategyRoutes.js";
import { startEmailMarketingStrategyWorker } from "./services/emailMarketingStrategyWorker.js";
import voiceCallRoutes from "./routes/voiceCallRoutes.js";
import plivoWebhookRoutes from "./routes/plivoWebhookRoutes.js";

const app = express();

app.use(helmet());

const PORT = Number(process.env.PORT || 6001);
const HOST = process.env.HOST || "127.0.0.1";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

// ============================================
// MIDDLEWARE
// ============================================

app.use(
  cors({
    origin: [FRONTEND_URL],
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
    path: req.baseUrl + req.path,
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

// ============================================
// PLIVO VOICE WEBHOOK ROUTES
// ============================================

app.use("/api/plivo/webhooks", plivoWebhookRoutes);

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
app.use("/api/support/tickets", supportTicketRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/activity-logs", activityLogRoutes);
app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/whatsapp-accounts", whatsAppAccountRoutes);
app.use("/api/meta-app-connections", metaAppConnectionRoutes);
app.use("/api/whatsapp-qr-connections", whatsAppQrConnectionRoutes);
app.use("/api/qr-test-recipient", qrTestRecipientRoutes);
app.use("/api/internal/qr-delivery", qrDeliveryRoutes);

app.use("/api/meta-business-portfolios", metaBusinessPortfolioRoutes);
app.use("/api/whatsapp-messages", whatsAppMessageRoutes);
app.use("/api/organization-inbox", organizationInboxRoutes);
app.use("/api/campaigns", campaignRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/organization-dashboard", organizationDashboardRoutes);
app.use("/api/organization-workspace", organizationWorkspaceRoutes);
app.use("/api/admin-dashboard", adminDashboardRoutes);
app.use("/api/organization-campaigns", organizationCampaignRoutes);
app.use("/api/meta-onboarding", metaOnboardingRoutes);
app.use("/api/voice-agents", voiceAgentRoutes);
app.use("/api/voice-campaigns", voiceCampaignRoutes);
app.use("/api/email-media", express.static(emailMediaRoot(), {
  index: false,
  dotfiles: "deny",
  redirect: false,
  maxAge: "7d",
  setHeaders(res) {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("X-Content-Type-Options", "nosniff");
  },
}));

app.use("/api/email-campaigns", emailCampaignRoutes);
app.use("/api/customer-directory", customerDirectoryRoutes);
app.use("/api/internal/qr-preferences", qrPreferenceRoutes);
app.use("/api/email-marketing-strategies", emailMarketingStrategyRoutes);
app.use("/api/product-integrations", productIntegrationRoutes);
app.use("/api/product-collections", marketingProductCollectionRoutes);
app.use("/api/email-unsubscribe", emailUnsubscribeRoutes);
app.use("/api/email-engagement", emailEngagementPublicRoutes);
app.use("/api/voice-calls", voiceCallRoutes);
app.use("/api/instagram-studio", instagramStudioRoutes);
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
    startCommunicationPreferenceRecoveryWorker();
    startWhatsAppWebhookRecoveryWorker();
  startProductIntegrationSyncWorker();

    // Allow API-only development and maintenance processes.
    if (process.env.CAMPAIGN_WORKER_ENABLED !== "false") {
      startCampaignWorker();
    } else {
      console.log("[CAMPAIGN WORKER] Disabled by configuration.");
    }


    // Independent Voice Campaign worker.
    // Dry-run execution only.
    if (process.env.VOICE_CAMPAIGN_WORKER_ENABLED === "true") {
      startVoiceCampaignWorker();
    } else {
      console.log("[VOICE CAMPAIGN WORKER] Disabled by configuration.");
    }

    startPlivoBillingWorker();

    startEmailCampaignWorker();
    startLiveEmailCampaignWorker();
    startEmailMailboxWorker();
    startEmailMarketingStrategyWorker();
    startInstagramStudioWorker();

    const server = app.listen(PORT, HOST, () => {
      console.log(`SurelySend API running at http://${HOST}:${PORT}`);
    });
    attachPlivoGeminiBridge(server);
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
