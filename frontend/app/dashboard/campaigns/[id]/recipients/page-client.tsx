"use client";

import { useParams } from "next/navigation";
import CampaignRecipientsPage from "@/app/admin/campaigns/recipients/page-client";

export default function OrganizationCampaignRecipientsPage() {
  const params = useParams<{ id: string }>();

  return (
    <CampaignRecipientsPage
      organizationMode
      fixedCampaignId={params.id}
    />
  );
}
