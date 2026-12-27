const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");

const root = path.resolve(
  __dirname,
  "../.baileys-sessions/.preference-outbox"
);

fs.mkdirSync(root, {
  recursive: true,
  mode: 0o700,
});

const sessionPattern =
  /^qr-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let flushing = false;

async function deliver(file) {
  const filename = path.join(root, file);

  try {
    const payload = JSON.parse(
      fs.readFileSync(filename, "utf8")
    );

    const apiKey = process.env.QR_ENGINE_API_KEY;

    if (!apiKey) return;

    const response = await fetch(
      "http://127.0.0.1:6001/api/internal/qr-preferences/incoming",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-qr-engine-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!response.ok) {
      throw new Error("Callback HTTP " + response.status);
    }

    fs.unlinkSync(filename);
  } catch {
    // Keep unprocessed replies for retry.
    // Rotate retry order so one failed event does not block others.
    try {
      const now = new Date();
      fs.utimesSync(filename, now, now);
    } catch {}

    console.warn(
      "[QR PREFERENCE CALLBACK] Pending retry."
    );
  }
}

async function flush() {
  if (flushing || !process.env.QR_ENGINE_API_KEY) {
    return;
  }

  flushing = true;

  try {
    const files = fs.readdirSync(root)
      .filter(name => /^[a-f0-9]{64}\.json$/.test(name))
      .map(name => {
        try {
          return {
            name,
            time: fs.statSync(
              path.join(root, name)
            ).mtimeMs,
          };
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => a.time - b.time)
      .slice(0, 100);

    // Bound concurrent requests to the main API.
    for (let n = 0; n < files.length; n += 5) {
      await Promise.all(
        files.slice(n, n + 5)
          .map(item => deliver(item.name))
      );
    }
  } catch {
    console.error(
      "[QR PREFERENCE CALLBACK] Unable to process pending queue."
    );
  } finally {
    flushing = false;
  }
}

function enqueuePreferenceReply(payload) {
  if (
    !sessionPattern.test(payload.sessionId) ||
    !/^[1-9]\d{7,14}$/.test(payload.phoneNumber) ||
    typeof payload.messageId !== "string" ||
    !payload.messageId ||
    payload.messageId.length > 200 ||
    typeof payload.reply !== "string" ||
    !payload.reply.trim() ||
    payload.reply.length > 10000
  ) return;

  const key = createHash("sha256")
    .update(JSON.stringify([
      payload.sessionId,
      payload.phoneNumber,
      payload.messageId,
    ]))
    .digest("hex");

  const destination = path.join(root, key + ".json");

  if (!fs.existsSync(destination)) {
    const temporary = destination + "." + randomUUID() + ".tmp";

    try {
      fs.writeFileSync(
        temporary,
        JSON.stringify(payload),
        { mode: 0o600, flag: "wx" }
      );

      fs.renameSync(temporary, destination);
    } finally {
      if (fs.existsSync(temporary)) {
        fs.unlinkSync(temporary);
      }
    }
  }

  void flush();
}

// Retry persisted events, including after a process restart.
const timer = setInterval(() => {
  void flush();
}, 15000);

timer.unref();

module.exports = { enqueuePreferenceReply };
