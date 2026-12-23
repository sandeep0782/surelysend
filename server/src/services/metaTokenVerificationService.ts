const GRAPH_API_VERSION =
  process.env.META_GRAPH_API_VERSION || "v23.0";

async function verifyMetaToken({
  metaAppId,
  appSecret,
  accessToken,
  requiredScopes,
}: {
  metaAppId: string;
  appSecret: string;
  accessToken: string;
  requiredScopes: string[];
}): Promise<void> {
  const url = new URL(
    `https://graph.facebook.com/${GRAPH_API_VERSION}/debug_token`,
  );

  url.searchParams.set("input_token", accessToken);

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${metaAppId}|${appSecret}`,
    },
    signal: AbortSignal.timeout(15000),
    redirect: "error",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Meta token verification failed.");
  }

  const result = await response.json() as {
    data?: {
      app_id?: string;
      is_valid?: boolean;
      expires_at?: number;
      data_access_expires_at?: number;
      scopes?: string[];
    };
  };

  const data = result.data;
  const now = Math.floor(Date.now() / 1000);

  if (
    !data?.is_valid ||
    String(data.app_id) !== metaAppId
  ) {
    throw new Error(
      "Access token is invalid or belongs to another Meta App.",
    );
  }

  if (
    (data.expires_at && data.expires_at <= now) ||
    (data.data_access_expires_at &&
      data.data_access_expires_at <= now)
  ) {
    throw new Error("Meta access token has expired.");
  }

  const scopes = data.scopes || [];

  if (
    !requiredScopes.every(scope => scopes.includes(scope))
  ) {
    throw new Error(
      "Required Meta business management permissions are missing.",
    );
  }
}


type MetaTokenInput = {
  metaAppId: string;
  appSecret: string;
  accessToken: string;
};

export async function verifyMetaDiscoveryToken(
  input: MetaTokenInput,
): Promise<void> {
  await verifyMetaToken({
    ...input,
    requiredScopes: [
      "business_management",
      "whatsapp_business_management",
    ],
  });
}

export async function verifyMetaSendingToken(
  input: MetaTokenInput,
): Promise<void> {
  await verifyMetaToken({
    ...input,
    requiredScopes: [
      "whatsapp_business_messaging",
      "whatsapp_business_management",
    ],
  });
}
