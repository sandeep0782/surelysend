const DEFAULT_TIMEOUT_MS = 10000;

export interface QrEngineSession {
  status:
    | "disconnected"
    | "connecting"
    | "qr-ready"
    | "connected"
    | "error";
  phone: string | null;
  name: string | null;
  lastError: string | null;
  updatedAt: string;
  qrAvailable: boolean;
}

interface QrEngineHealthResponse {
  success: boolean;
  service: string;
  status: string;
}

interface QrEngineSessionResponse {
  success: boolean;
  session: QrEngineSession;
}

interface QrEngineQrResponse {
  success: boolean;
  qr: string;
}

async function requestQrEngine<T>(
  path: string,
  method: "GET" | "POST" = "GET",
  body?: unknown,
): Promise<T> {
  const baseUrl = process.env.QR_ENGINE_URL;
  const apiKey = process.env.QR_ENGINE_API_KEY;

  if (!baseUrl || !apiKey) {
    throw new Error("QR Engine configuration is missing");
  }

  const response = await fetch(
    new URL(path, baseUrl),
    {
      method,
      headers: {
        "x-qr-engine-key": apiKey,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    }
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const detail =
      errorBody &&
      typeof errorBody === "object" &&
      typeof errorBody.message === "string"
        ? errorBody.message
        : "QR engine rejected the request";

    throw new Error(
      `QR Engine HTTP ${response.status}: ${detail}`
    );
  }

  return (await response.json()) as T;
}

export async function getQrEngineHealth() {
  return requestQrEngine<QrEngineHealthResponse>(
    "/internal/health"
  );
}

export async function getQrEngineSession() {
  return requestQrEngine<QrEngineSessionResponse>(
    "/internal/session"
  );
}

export async function getQrEngineQrCode() {
  return requestQrEngine<QrEngineQrResponse>(
    "/internal/session/qr"
  );
}


function validateQrSessionId(sessionId: string): void {
  if (
    !/^qr-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)
  ) {
    throw new Error("Invalid QR session ID");
  }
}

export async function startQrEngineSession(sessionId: string) {
  validateQrSessionId(sessionId);

  return requestQrEngine<QrEngineSessionResponse>(
    `/internal/sessions/${sessionId}/start`,
    "POST",
  );
}

export async function getQrEngineSessionById(sessionId: string) {
  validateQrSessionId(sessionId);

  try {
    return await requestQrEngine<QrEngineSessionResponse>(
      `/internal/sessions/${sessionId}`,
    );
  } catch (error) {
    if (
      error instanceof Error &&
      /^QR Engine HTTP 404:/.test(error.message)
    ) {
      return {
        success: true,
        session: {
          status: "disconnected" as const,
          phone: null,
          name: null,
          lastError: null,
          updatedAt: new Date().toISOString(),
          qrAvailable: false,
        },
      };
    }

    throw error;
  }
}

export async function getQrEngineQrCodeById(sessionId: string) {
  validateQrSessionId(sessionId);

  return requestQrEngine<QrEngineQrResponse>(
    `/internal/sessions/${sessionId}/qr`,
  );
}


export async function sendQrEngineTestMessage(
  sessionId: string,
  phoneNumber: string,
  text: string,
) {
  validateQrSessionId(sessionId);

  const result = await requestQrEngine<{
    success: boolean;
    message: {
      messageId: string;
      recipient: string;
      status: string;
    };
  }>(
    `/internal/sessions/${sessionId}/send`,
    "POST",
    { phoneNumber, text },
  );

  return {
    success: result.success,
    ...result.message,
  };
}


export async function sendQrEngineImageMessage(
  sessionId: string,
  phoneNumber: string,
  imageUrl: string,
  caption: string,
) {
  validateQrSessionId(sessionId);

  const result = await requestQrEngine<{
    success: boolean;
    message: {
      messageId: string;
      recipient: string;
      status: string;
      type: string;
    };
  }>(
    `/internal/sessions/${sessionId}/send-image`,
    "POST",
    { phoneNumber, imageUrl, caption },
  );

  return {
    success: result.success,
    ...result.message,
  };
}


export async function sendQrEngineProductPreview(
  sessionId: string,
  phoneNumber: string,
  productUrl: string,
  text: string,
  imageUrl: string,
) {
  validateQrSessionId(sessionId);

  const result = await requestQrEngine<{
    success: boolean;
    message: {
      messageId: string;
      recipient: string;
      status: string;
      type: string;
    };
  }>(
    `/internal/sessions/${sessionId}/send-product-preview`,
    "POST",
    { phoneNumber, productUrl, text, imageUrl },
  );

  return {
    success: result.success,
    ...result.message,
  };
}
