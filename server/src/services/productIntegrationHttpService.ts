import https from "node:https";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import type {
  ProductIntegrationCredentials,
} from "./productIntegrationCredentialService.js";

export interface ProductApiConnection {
  apiBaseUrl: string;
  productEndpoint: string;
  authType: "none" | "bearer" | "api_key" | "basic";
  apiKeyHeader?: string;
}

const MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 30000;

function isPublicIPv4(address: string): boolean {
  if (isIP(address) !== 4) return false;

  const [a, b, c] = address.split(".").map(Number);

  if (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  ) {
    return false;
  }

  return true;
}

function validateUrl(url: URL): URL {
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hash ||
    (url.port && url.port !== "443") ||
    isIP(url.hostname) ||
    !url.hostname.includes(".") ||
    url.hostname.endsWith(".")
  ) {
    throw new Error(
      "A valid public HTTPS API URL is required."
    );
  }

  return url;
}

export function buildProductApiUrl(
  connection: ProductApiConnection,
  query: Record<string, string | number> = {}
): URL {
  const base = validateUrl(new URL(connection.apiBaseUrl));

  if (base.search) {
    throw new Error("API base URL must not contain query parameters.");
  }

  const endpoint = connection.productEndpoint.trim();

  if (
    !endpoint ||
    endpoint.startsWith("//") ||
    endpoint.includes("\\") ||
    /^[a-z][a-z0-9+.-]*:/i.test(endpoint)
  ) {
    throw new Error("Invalid product API endpoint.");
  }

  const url = validateUrl(new URL(
    base.href.replace(/\/+$/, "") + "/" +
    endpoint.replace(/^\/+/, "")
  ));

  if (url.origin !== base.origin) {
    throw new Error("API endpoint must use the configured origin.");
  }

  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, String(value));
  }

  return url;
}

function requestHeaders(
  connection: ProductApiConnection,
  credentials: ProductIntegrationCredentials
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Encoding": "identity",
    "User-Agent": "SurelySend-ProductIntegration/1.0",
  };

  function required(value: string | undefined): string {
    if (!value || /[\r\n\0]/.test(value)) {
      throw new Error("Required API credentials are missing or invalid.");
    }
    return value;
  }

  switch (connection.authType) {
    case "none":
      break;

    case "bearer":
      headers.Authorization =
        "Bearer " + required(credentials.token);
      break;

    case "api_key": {
      const name = connection.apiKeyHeader || "X-API-Key";

      if (!/^(x-[a-z0-9-]*api[a-z0-9-]*key|api-key|apikey)$/i.test(name)) {
        throw new Error("Unsupported API key header.");
      }

      headers[name] = required(credentials.apiKey);
      break;
    }

    case "basic": {
      const username = required(credentials.username);
      const password = required(credentials.password);

      if (username.includes(":")) {
        throw new Error("Invalid Basic authentication username.");
      }

      headers.Authorization =
        "Basic " +
        Buffer.from(username + ":" + password).toString("base64");
      break;
    }

    default:
      throw new Error("Unsupported API authentication method.");
  }

  return headers;
}

async function resolvePublicAddress(hostname: string): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const addresses = await Promise.race([
      lookup(hostname, { all: true, family: 4 }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("API DNS lookup timed out.")),
          5000
        );
      }),
    ]);

    if (
      !addresses.length ||
      addresses.some(item => !isPublicIPv4(item.address))
    ) {
      throw new Error("API hostname does not resolve to a permitted public address.");
    }

    return addresses[0].address;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchProductApiJson(
  connection: ProductApiConnection,
  credentials: ProductIntegrationCredentials,
  query: Record<string, string | number> = {}
): Promise<unknown> {
  const url = buildProductApiUrl(connection, query);
  const headers = requestHeaders(connection, credentials);
  const address = await resolvePublicAddress(url.hostname);

  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const request = https.request({
      hostname: address,
      port: 443,
      servername: url.hostname,
      path: url.pathname + url.search,
      method: "GET",
      agent: false,
      rejectUnauthorized: true,
      headers: {
        ...headers,
        Host: url.host,
      },
    }, response => {
      const status = response.statusCode || 0;

      if (status < 200 || status >= 300) {
        response.destroy();
        reject(new Error("Product API returned HTTP " + status + "."));
        return;
      }

      const contentType = String(
        response.headers["content-type"] || ""
      );

      if (!/application\/(?:json|[a-z0-9.+-]+\+json)\b/i.test(contentType)) {
        response.destroy();
        reject(new Error("Product API must return JSON."));
        return;
      }

      const encoding = response.headers["content-encoding"];

      if (encoding && encoding !== "identity") {
        response.destroy();
        reject(new Error("Unsupported API response encoding."));
        return;
      }

      const declaredLength = Number(
        response.headers["content-length"] || 0
      );

      if (declaredLength > MAX_RESPONSE_BYTES) {
        response.destroy();
        reject(new Error("Product API response is too large."));
        return;
      }

      const chunks: Buffer[] = [];
      let received = 0;

      response.on("data", (chunk: Buffer) => {
        received += chunk.length;

        if (received > MAX_RESPONSE_BYTES) {
          response.destroy();
          request.destroy();
          reject(new Error("Product API response exceeded 10 MB."));
          return;
        }

        chunks.push(chunk);
      });

      response.on("aborted", () => {
        reject(new Error("Product API response was interrupted."));
      });

      response.on("error", () => {
        reject(new Error("Unable to read product API response."));
      });

      response.on("end", () => {
        try {
          const data = JSON.parse(
            Buffer.concat(chunks).toString("utf8")
          );
          resolve(data);
        } catch {
          reject(new Error("Product API returned invalid JSON."));
        }
      });
    });

    timer = setTimeout(() => {
      request.destroy();
      reject(new Error("Product API request timed out."));
    }, REQUEST_TIMEOUT_MS);

    request.on("error", () => {
      reject(new Error("Unable to connect securely to product API."));
    });

    request.on("close", () => {
      if (timer) clearTimeout(timer);
    });

    request.end();
  });
}
