const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || "v23.0";

const GRAPH_API_URL = "https://graph.facebook.com";

type MetaRecord = Record<string, unknown>;

interface MetaListResponse<T> {
  data?: T[];
  paging?: {
    next?: string;
  };
}

interface MetaBusiness {
  id: string;
  name?: string;
}

interface MetaWaba {
  id: string;
  name?: string;
  currency?: string;
  timezone_id?: string;
}

interface MetaPhone {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
  code_verification_status?: string;
}

async function metaGet<T>(path: string, accessToken: string): Promise<T> {
  const response = await fetch(
    `${GRAPH_API_URL}/${GRAPH_API_VERSION}/${path}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      `Meta API request failed (HTTP ${response.status}).`,
    );
  }

  return data as T;
}

async function metaGetAll<T>(path: string, accessToken: string): Promise<T[]> {
  const results: T[] = [];
  let next: string | undefined =
    `${GRAPH_API_URL}/${GRAPH_API_VERSION}/${path}`;

  const allowedPrefix = `${GRAPH_API_URL}/${GRAPH_API_VERSION}/`;

  for (let page = 0; next && page < 20; page++) {
    if (!next.startsWith(allowedPrefix)) {
      throw new Error("Unexpected Meta pagination URL.");
    }

    const response = await fetch(next, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });

    const data = (await response.json()) as MetaListResponse<T> & {
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(
        `Meta API request failed (HTTP ${response.status}).`,
      );
    }

    results.push(...(data.data || []));
    next = data.paging?.next;
  }

  if (next) {
    throw new Error("Meta discovery exceeded the pagination limit.");
  }

  return results;
}

export async function discoverMetaBusiness(
  businessPortfolioId: string,
  accessToken: string,
) {
  if (!/^\d+$/.test(businessPortfolioId)) {
    throw new Error("Invalid Business Portfolio ID.");
  }

  const business = await metaGet<MetaBusiness>(
    `${businessPortfolioId}?fields=id,name`,
    accessToken,
  );

  const owned = await metaGetAll<MetaWaba>(
    `${businessPortfolioId}/owned_whatsapp_business_accounts?fields=id,name,currency,timezone_id`,
    accessToken,
  );

  const shared = await metaGetAll<MetaWaba>(
    `${businessPortfolioId}/client_whatsapp_business_accounts?fields=id,name,currency,timezone_id`,
    accessToken,
  );

  const accounts = [
    ...new Map([...owned, ...shared].map((waba) => [waba.id, waba])).values(),
  ];

  const whatsappAccounts = [];

  for (const waba of accounts) {
    const phones = await metaGetAll<MetaPhone>(
      `${waba.id}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status`,
      accessToken,
    );

    whatsappAccounts.push({
      wabaId: waba.id,
      wabaName: waba.name,
      currency: waba.currency,
      timezoneId: waba.timezone_id,
      phoneNumbers: phones.map((phone) => ({
        phoneNumberId: phone.id,
        displayPhoneNumber: phone.display_phone_number,
        verifiedName: phone.verified_name,
        qualityRating: phone.quality_rating,
        verificationStatus: phone.code_verification_status,
      })),
    });
  }

  return {
    businessPortfolioId: business.id,
    businessName: business.name,
    totalWabas: whatsappAccounts.length,
    whatsappAccounts,
  };
}
