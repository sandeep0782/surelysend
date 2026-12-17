const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const envPath = path.join(__dirname, "../../.env");

if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
    }
  }
}

const appSecret = process.env.META_APP_SECRET;

if (!appSecret) {
  console.error("META_APP_SECRET is missing.");
  process.exit(1);
}

const [wabaId, phoneNumberId] = process.argv.slice(2);

if (!wabaId || !phoneNumberId) {
  console.error(
    "Usage: node scripts/testWhatsAppWebhook.cjs <WABA_ID> <PHONE_NUMBER_ID>",
  );
  process.exit(1);
}

const payload = {
  object: "whatsapp_business_account",
  entry: [
    {
      id: wabaId,
      changes: [
        {
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            metadata: {
              phone_number_id: phoneNumberId,
            },
            statuses: [
              {
                id: `local-test-${crypto.randomUUID()}`,
                status: "delivered",
                timestamp: String(Math.floor(Date.now() / 1000)),
              },
            ],
          },
        },
      ],
    },
  ],
};

const body = JSON.stringify(payload);

const signature =
  "sha256=" + crypto.createHmac("sha256", appSecret).update(body).digest("hex");

async function main() {
  const response = await fetch("http://localhost:6001/api/webhooks/whatsapp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": signature,
    },
    body,
  });

  console.log("HTTP Status:", response.status);
  console.log("Response:", await response.text());
}

main().catch(console.error);
