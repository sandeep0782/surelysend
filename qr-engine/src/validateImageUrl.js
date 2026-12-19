const dns = require("node:dns").promises;
const net = require("node:net");

function isPublicIp(address) {
  if (net.isIP(address) === 4) {
    const parts = address.split(".").map(Number);
    const [a, b, c] = parts;

    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 0 && c === 2) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113)
    );
  }

  if (net.isIP(address) === 6) {
    const normalized = address.toLowerCase();

    if (normalized.includes(".")) return false;

    const first = Number.parseInt(normalized.split(":")[0] || "0", 16);

    return !(
      normalized === "::" ||
      normalized === "::1" ||
      normalized.startsWith("::ffff:") ||
      (first & 0xfe00) === 0xfc00 ||
      (first & 0xffc0) === 0xfe80 ||
      (first & 0xff00) === 0xff00 ||
      (first & 0xffc0) === 0x2001
    );
  }

  return false;
}

async function validateImageUrl(value) {
  if (typeof value !== "string" || value.length > 2048) {
    throw new Error("Invalid image URL");
  }

  const url = new URL(value);

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443") ||
    url.hash
  ) {
    throw new Error("A public HTTPS image URL is required");
  }

  const host = url.hostname.toLowerCase();

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Private image URLs are not allowed");
  }

  const addresses = await dns.lookup(host, { all: true });

  if (!addresses.length || addresses.some(({ address }) => !isPublicIp(address))) {
    throw new Error("Image URL must resolve to public IP addresses");
  }

  return url.toString();
}

module.exports = { validateImageUrl, isPublicIp };
