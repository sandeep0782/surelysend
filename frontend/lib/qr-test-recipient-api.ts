export interface QrTestRecipient {
  contactId: string;
  name: string;
  maskedPhone: string;
  eligible: boolean;
}

interface RecipientResponse {
  success: boolean;
  message?: string;
  recipient: QrTestRecipient | null;
}

async function request(
  method: "GET" | "PATCH" | "DELETE",
  organizationId?: string,
  contactId?: string,
): Promise<QrTestRecipient | null> {
  const params = new URLSearchParams();

  if (organizationId) {
    params.set("organization", organizationId);
  }

  const query = params.toString();

  const response = await fetch(
    `/api/proxy/qr-test-recipient${query ? `?${query}` : ""}`,
    {
      method,
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      ...(method === "PATCH"
        ? { body: JSON.stringify({ contactId }) }
        : {}),
    },
  );

  const result = (await response.json()) as RecipientResponse;

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "QR test recipient request failed",
    );
  }

  return result.recipient;
}

export const qrTestRecipientApi = {
  get: (organizationId?: string) =>
    request("GET", organizationId),

  update: (contactId: string, organizationId?: string) =>
    request("PATCH", organizationId, contactId),

  clear: (organizationId?: string) =>
    request("DELETE", organizationId),
};
