export const instant = false;

import RunDeliveryReportPage from "@/app/admin/campaigns/[campaignId]/runs/[runId]/page-client";

export default function OrganizationRunDeliveryReportPage() {
  return <RunDeliveryReportPage organizationMode />;
}
