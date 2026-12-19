export const instant = false;

import EditCampaignPage from "@/app/admin/campaigns/[campaignId]/edit/page-client";

export default function OrganizationCampaignEditPage() {
  return <EditCampaignPage organizationMode />;
}
