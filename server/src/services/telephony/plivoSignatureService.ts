import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

interface PlivoSignatureInput {
  url: string;
  method: "GET" | "POST";
  nonce: string;
  signature: string;
  params?: Record<string, unknown>;
}

export function verifyPlivoSignature(
  input: PlivoSignatureInput
): boolean {
  const authToken = process.env.PLIVO_AUTH_TOKEN?.trim();

  if (
    !authToken ||
    !input.nonce ||
    !input.signature ||
    !input.url
  ) {
    return false;
  }

  if (
    input.nonce.length > 256 ||
    input.signature.length > 2048 ||
    input.url.length > 4096
  ) {
    return false;
  }

  let url: URL;

  try {
    url = new URL(input.url);
  } catch {
    return false;
  }

  if (
    url.origin !== "https://surelysend.com" ||
    !url.pathname.startsWith("/api/plivo/webhooks/") ||
    url.username ||
    url.password ||
    url.hash
  ) {
    return false;
  }

  let payload = input.url;

  if (input.method === "POST") {
    const params = input.params ?? {};
    const keys = Object.keys(params).sort();

    if (keys.length > 100) {
      return false;
    }

    let serialized = "";

    for (const key of keys) {
      const value = params[key];

      if (typeof value !== "string") {
        return false;
      }

      serialized += key + value;
    }

    if (serialized) {
      payload += "." + serialized;
    }
  } else if (input.method !== "GET") {
    return false;
  }

  payload += "." + input.nonce;

  const expected = Buffer.from(
    createHmac("sha256", authToken)
      .update(payload, "utf8")
      .digest("base64"),
    "utf8"
  );

  return input.signature.split(",").some(value => {
    const received = Buffer.from(value.trim(), "utf8");

    return (
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    );
  });
}
