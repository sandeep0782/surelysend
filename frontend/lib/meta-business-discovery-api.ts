const API_URL =
  "/api/proxy";

export interface MetaDiscoveredPhone {
  phoneNumberId: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  qualityRating?: string;
  verificationStatus?: string;
}

export interface MetaDiscoveredWaba {
  wabaId: string;
  wabaName?: string;
  currency?: string;
  timezoneId?: string;
  phoneNumbers: MetaDiscoveredPhone[];
}

export interface MetaBusinessDiscovery {
  businessPortfolioId: string;
  businessName?: string;
  totalWabas: number;
  whatsappAccounts: MetaDiscoveredWaba[];
}

export async function fetchMetaBusinessDetails(
  organizationId: string,
  metaAppConnectionId: string,
  businessPortfolioId: string,
): Promise<MetaBusinessDiscovery> {
  const params = new URLSearchParams({
    organizationId,
    metaAppConnectionId,
    businessPortfolioId,
  });

  const response = await fetch(
    `${API_URL}/whatsapp-accounts/meta-discovery?${params}`,
    {
      credentials: "include",
      cache: "no-store",
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Unable to fetch Meta Business details.",
    );
  }

  return result.data as MetaBusinessDiscovery;
}
