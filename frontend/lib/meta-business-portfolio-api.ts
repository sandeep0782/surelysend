import type { MetaBusinessDiscovery } from "./meta-business-discovery-api";

const API_URL = "/api/proxy";

export interface SavedMetaBusinessPortfolio extends MetaBusinessDiscovery {
  _id: string;
  organizationId: string;
  lastSyncedAt: string;
  createdAt: string;
  updatedAt: string;
}

export async function fetchAndSaveMetaPortfolio(
  organizationId: string,
  metaAppConnectionId: string,
  businessPortfolioId: string,
): Promise<SavedMetaBusinessPortfolio> {
  const response = await fetch(
    `${API_URL}/meta-business-portfolios/fetch-and-save`,
    {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        organizationId,
        metaAppConnectionId,
        businessPortfolioId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Unable to fetch and save Meta Business Portfolio.",
    );
  }

  return result.data as SavedMetaBusinessPortfolio;
}

export async function saveMetaPortfolio(
  organizationId: string,
  metaAppConnectionId: string,
  businessPortfolioId: string,
  phoneNumberId: string,
): Promise<SavedMetaBusinessPortfolio> {
  const response = await fetch(`${API_URL}/meta-business-portfolios/save`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      organizationId,
      metaAppConnectionId,
      businessPortfolioId,
      phoneNumberId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Unable to save portfolio.");
  }

  return result.data as SavedMetaBusinessPortfolio;
}
