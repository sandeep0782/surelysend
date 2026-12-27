const {
  enqueuePreferenceReply,
} = require("./preferenceOutbox");

const path = require("node:path");
const fs = require("node:fs");
const pino = require("pino");

const authRoot = path.resolve(__dirname, "../.baileys-sessions");
fs.mkdirSync(authRoot, { recursive: true, mode: 0o700 });

const sessions = new Map();
const logger = pino({ level: "silent" });

let baileysPromise;

function loadBaileys() {
  if (!baileysPromise) {
    baileysPromise = import("@whiskeysockets/baileys");
  }
  return baileysPromise;
}

function validateSessionId(id) {
  if (
    typeof id !== "string" ||
    !/^qr-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
  ) {
    throw new Error("Invalid QR session ID");
  }
}

function publicState(s) {
  return {
    sessionId: s.id,
    status: s.status,
    phone: s.phone,
    name: s.name,
    qrAvailable: Boolean(s.qr),
    lastError: s.lastError,
    updatedAt: s.updatedAt,
  };
}

function update(s, changes) {
  Object.assign(s, changes, {
    updatedAt: new Date().toISOString(),
  });
}

async function connect(s) {
  if (s.stopping) return;

  const baileys = await loadBaileys();
  const makeWASocket = baileys.default;
  const {
    useMultiFileAuthState,
    DisconnectReason,
  } = baileys;

  const directory = path.join(authRoot, s.id);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });

  const { state, saveCreds } =
    await useMultiFileAuthState(directory);

  if (s.stopping) return;

  const generation = ++s.generation;

  const socket = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    logger,
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  s.socket = socket;

  socket.ev.on("creds.update", saveCreds);


  socket.ev.on("messages.upsert", (event) => {
    if (s.stopping || generation !== s.generation) return;

    // Do not process imported chat history.
    if (event.type !== "notify") return;

    for (const item of event.messages || []) {
      const key = item.key;

      if (!key || key.fromMe !== false || !key.id) {
        continue;
      }

      const jid = String(key.remoteJid || "");

      // Accept direct phone-number chats only.
      // An alternate verified phone JID may accompany a LID.
      const phoneJid = jid.endsWith("@s.whatsapp.net")
        ? jid
        : jid.endsWith("@lid")
          ? String(key.remoteJidAlt || "")
          : "";

      const match = phoneJid.match(
        /^([1-9]\d{7,14})@s\.whatsapp\.net$/
      );

      if (!match) continue;

      const body =
        item.message?.ephemeralMessage?.message ||
        item.message;

      if (!body) continue;

      const reply =
        body.conversation ||
        body.extendedTextMessage?.text ||
        body.buttonsResponseMessage?.selectedDisplayText ||
        body.listResponseMessage?.title ||
        body.templateButtonReplyMessage?.selectedDisplayText;

      if (
        typeof reply !== "string" ||
        !reply.trim()
      ) continue;

      try {
        enqueuePreferenceReply({
          sessionId: s.id,
          phoneNumber: match[1],
          messageId: key.id,
          reply,
        });
      } catch {
        console.error(
          "[QR PREFERENCE CALLBACK] Unable to queue incoming reply."
        );
      }
    }
  });

  socket.ev.on("messages.update", (updates) => {
    if (s.stopping || generation !== s.generation) return;

    for (const item of updates) {
      if (!item.key?.fromMe || !item.key?.id) continue;

      const ack = item.update?.status;
      const status =
        ack === 3 ? "delivered" :
        ack === 4 || ack === 5 ? "read" :
        null;

      if (!status) continue;

      const apiKey = process.env.QR_ENGINE_API_KEY;

      if (!apiKey) continue;

      void fetch("http://127.0.0.1:6001/api/internal/qr-delivery/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-qr-engine-key": apiKey,
        },
        body: JSON.stringify({
          sessionId: s.id,
          messageId: item.key.id,
          status,
        }),
        signal: AbortSignal.timeout(5000),
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          console.log("[QR DELIVERY CALLBACK]", {
            messageId: item.key.id,
            status,
          });
        })
        .catch((error) => {
          console.error("[QR DELIVERY CALLBACK ERROR]", {
            messageId: item.key.id,
            error: error.message,
          });
        });
    }
  });

  socket.ev.on("message-receipt.update", (updates) => {
    for (const item of updates) {
      console.log("[QR RECEIPT]", {
        sessionId: s.id,
        messageId: item.key?.id,
        receipts: item.receipt?.length ?? 0
      });
    }
  });


  socket.ev.on("connection.update", async (event) => {
    if (s.stopping || generation !== s.generation) return;

    const { connection, qr, lastDisconnect } = event;

    if (qr) {
      update(s, {
        status: "qr-ready",
        qr,
        lastError: null,
      });
      console.log("[QR ENGINE] QR ready:", s.id);
    }

    if (connection === "open") {
      update(s, {
        status: "connected",
        qr: null,
        phone: socket.user?.id?.split(":")[0]?.split("@")[0] || null,
        name: socket.user?.name || null,
        lastError: null,
      });
      s.retries = 0;
      console.log("[QR ENGINE] Connected:", s.id);
    }

    if (connection === "close") {
      const statusCode =
        lastDisconnect?.error?.output?.statusCode;

      console.error("[QR ENGINE] Disconnect details:", {
        sessionId: s.id,
        statusCode,
        message: lastDisconnect?.error?.message,
        reason: lastDisconnect?.error?.output?.payload,
      });

      const loggedOut =
        statusCode === DisconnectReason.loggedOut;

      update(s, {
        status: loggedOut ? "disconnected" : "connecting",
        qr: null,
        lastError: lastDisconnect?.error?.message || null,
      });

      if (loggedOut) {
        console.log("[QR ENGINE] Logged out:", s.id);
        return;
      }

      if (s.retries >= 5) {
        update(s, {
          status: "error",
          lastError: "WhatsApp reconnection limit reached",
        });
        return;
      }

      s.retries += 1;

      const delay = Math.min(2000 * s.retries, 10000);

      console.log(
        "[QR ENGINE] Reconnecting:",
        s.id,
        "attempt",
        s.retries
      );

      s.timer = setTimeout(() => {
        if (s.stopping || generation !== s.generation) return;

        try {
          socket.ev.removeAllListeners();
          socket.ws?.close();
        } catch {}

        connect(s).catch((error) => {
          update(s, {
            status: "error",
            lastError: error.message,
          });
        });
      }, delay);
    }
  });
}

function createSession(sessionId) {
  validateSessionId(sessionId);

  if (sessions.has(sessionId)) {
    const existing = sessions.get(sessionId);

    if (
      existing.status === "error" ||
      existing.status === "disconnected"
    ) {
      existing.retries = 0;
      existing.stopping = false;
      clearTimeout(existing.timer);
      existing.generation += 1;

      try {
        existing.socket?.ev?.removeAllListeners();
        existing.socket?.ws?.close();
      } catch {}

      update(existing, {
        status: "connecting",
        qr: null,
        lastError: null,
      });

      connect(existing).catch((error) => {
        update(existing, {
          status: "error",
          lastError: error.message,
        });
      });
    }

    return publicState(existing);
  }

  const session = {
    id: sessionId,
    status: "connecting",
    phone: null,
    name: null,
    qr: null,
    lastError: null,
    updatedAt: new Date().toISOString(),
    socket: null,
    retries: 0,
    timer: null,
    generation: 0,
    stopping: false,
  };

  sessions.set(sessionId, session);

  connect(session).catch((error) => {
    update(session, {
      status: "error",
      lastError: error.message,
    });
    console.error("[QR ENGINE] Connection error:", error);
  });

  return publicState(session);
}

function getSession(sessionId) {
  validateSessionId(sessionId);
  const session = sessions.get(sessionId);
  return session ? publicState(session) : null;
}

function getSessionQr(sessionId) {
  validateSessionId(sessionId);
  return sessions.get(sessionId)?.qr || null;
}

async function destroyAllSessions() {
  for (const session of sessions.values()) {
    session.stopping = true;
    session.generation += 1;
    clearTimeout(session.timer);

    try {
      session.socket?.ev?.removeAllListeners();
      session.socket?.ws?.close();
    } catch (error) {
      console.error("[QR ENGINE] Shutdown:", error.message);
    }
  }

  sessions.clear();
}


async function sendSessionMessage(sessionId, phoneNumber, text) {
  validateSessionId(sessionId);

  const session = sessions.get(sessionId);

  if (!session || session.status !== "connected" || !session.socket) {
    throw new Error("WhatsApp session is not connected");
  }

  const phone = String(phoneNumber).replace(/\D/g, "");

  if (!/^[1-9][0-9]{7,14}$/.test(phone)) {
    throw new Error("Invalid international phone number");
  }

  if (typeof text !== "string" || !text.trim() || text.length > 4096) {
    throw new Error("Message must contain 1–4096 characters");
  }

  const jid = `${phone}@s.whatsapp.net`;

  const result = await session.socket.sendMessage(jid, {
    text: text.trim(),
  });

  if (!result?.key?.id) {
    throw new Error("WhatsApp did not return a message ID");
  }

  return {
    messageId: result.key.id,
    recipient: phone,
    status: "sent",
  };
}


async function sendSessionImage(sessionId, phoneNumber, imageUrl, caption = "") {
  validateSessionId(sessionId);

  const session = sessions.get(sessionId);

  if (!session || session.status !== "connected" || !session.socket) {
    throw new Error("WhatsApp session is not connected");
  }

  const phone = String(phoneNumber).replace(/\D/g, "");

  if (!/^[1-9][0-9]{7,14}$/.test(phone)) {
    throw new Error("Invalid international phone number");
  }

  if (typeof imageUrl !== "string" || !/^https:\/\//i.test(imageUrl)) {
    throw new Error("A public HTTPS image URL is required");
  }

  if (typeof caption !== "string" || caption.length > 4096) {
    throw new Error("Invalid image caption");
  }

  const { downloadImage } = require("./downloadImage");
  const imageBuffer = await downloadImage(imageUrl);

  const result = await session.socket.sendMessage(
    `${phone}@s.whatsapp.net`,
    {
      image: imageBuffer,
      caption: caption.trim(),
    }
  );

  if (!result?.key?.id) {
    throw new Error("WhatsApp did not return a message ID");
  }

  return {
    messageId: result.key.id,
    recipient: phone,
    status: "sent",
    type: "image",
  };
}



async function sendSessionProductPreview(
  sessionId,
  phoneNumber,
  productUrl,
  text = "",
  imageUrl = ""
) {
  validateSessionId(sessionId);

  const session = sessions.get(sessionId);
  if (!session || session.status !== "connected" || !session.socket) {
    throw new Error("WhatsApp session is not connected");
  }

  const phone = String(phoneNumber).replace(/\D/g, "");
  if (!/^[1-9][0-9]{7,14}$/.test(phone)) {
    throw new Error("Invalid international phone number");
  }

  const url = new URL(productUrl);
  if (!["https:", "http:"].includes(url.protocol)) {
    throw new Error("Invalid product URL");
  }

  const messageText = String(text || "").trim();
  const finalText = messageText.includes(url.toString())
    ? messageText
    : [messageText, url.toString()].filter(Boolean).join("\n\n");

  if (finalText.length > 4096) {
    throw new Error("Product preview message exceeds 4096 characters");
  }

  const preview = {
    canonicalUrl: url.toString(),
    "matched-text": url.toString(),
    title: "View Product on MYSMME",
    description: "Tap to view this product and shop online.",
  };

  if (imageUrl && /^https:\/\//i.test(imageUrl)) {
    try {
      const { downloadImage } = require("./downloadImage");
      const sharp = require("sharp");
      const imageBuffer = await downloadImage(imageUrl);

      preview.jpegThumbnail = await sharp(imageBuffer)
        .resize(400, 400, {
          fit: "contain",
          position: "centre",
          background: { r: 255, g: 255, b: 255, alpha: 1 },
          withoutEnlargement: true,
        })
        .jpeg({ quality: 85 })
        .toBuffer();
    } catch (error) {
      console.warn(
        "[QR PREVIEW] Thumbnail unavailable:",
        error.message
      );
    }
  }

  const result = await session.socket.sendMessage(
    `${phone}@s.whatsapp.net`,
    {
      text: finalText,
      linkPreview: preview,
    }
  );

  if (!result?.key?.id) {
    throw new Error("WhatsApp did not return a message ID");
  }

  return {
    messageId: result.key.id,
    recipient: phone,
    status: "sent",
    type: "product-preview",
  };
}

function restoreSavedSessions() {
  const entries = fs.readdirSync(authRoot, {
    withFileTypes: true,
  });

  let restored = 0;

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;

    try {
      validateSessionId(entry.name);

      const credentials = path.join(
        authRoot,
        entry.name,
        "creds.json"
      );

      if (!fs.existsSync(credentials)) continue;

      createSession(entry.name);
      restored += 1;

      console.log(
        "[QR ENGINE] Restoring saved session:",
        entry.name
      );
    } catch (error) {
      console.error(
        "[QR ENGINE] Session restore failed:",
        entry.name,
        error.message
      );
    }
  }

  return restored;
}

module.exports = {
  restoreSavedSessions,
  createSession,
  getSession,
  getSessionQr,
  destroyAllSessions,
  sendSessionMessage,
  sendSessionImage,
  sendSessionProductPreview,
};
