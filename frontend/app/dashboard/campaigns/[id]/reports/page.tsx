export const instant = false;

import CampaignReportPage from "@/app/admin/campaigns/[campaignId]/page-client";

export default function OrganizationCampaignReportPage() {
  return <CampaignReportPage organizationMode />;
}
