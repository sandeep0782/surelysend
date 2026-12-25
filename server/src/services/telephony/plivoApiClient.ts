export class PlivoApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "PlivoApiError";
  }
}

export async function plivoRequest<T>(
  resource: string,
  method: "GET" | "POST" | "DELETE" = "GET",
  body?: Record<string, unknown>
): Promise<T> {
  const authId = process.env.PLIVO_AUTH_ID?.trim();
  const authToken = process.env.PLIVO_AUTH_TOKEN?.trim();

  if (!authId || !authToken) {
    throw new Error("Plivo credentials are not configured.");
  }

  if (!/^[A-Za-z0-9_/-]+$/.test(resource)) {
    throw new Error("Invalid Plivo API resource.");
  }

  if (
    method !== "GET" &&
    (
      process.env.VOICE_TELEPHONY_ENABLED !== "true" ||
      process.env.VOICE_TELEPHONY_LIVE_ENABLED !== "true"
    )
  ) {
    throw new Error("Live Plivo operations are disabled.");
  }

  const baseUrl = "https://api.plivo.com/v1";

  const url =
    `${baseUrl}/Account/${encodeURIComponent(authId)}/${resource}`;

  const authorization = Buffer
    .from(`${authId}:${authToken}`)
    .toString("base64");

  const response = await fetch(url, {
    method,
    redirect: "error",
    headers: {
      Authorization: `Basic ${authorization}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new PlivoApiError(
      response.status,
      `Plivo API request failed: HTTP ${response.status}`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return await response.json() as T;
}
