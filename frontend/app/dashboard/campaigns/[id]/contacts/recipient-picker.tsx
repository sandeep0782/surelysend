"use client";

import { useParams } from "next/navigation";
import CampaignRecipientsPage from "@/app/admin/campaigns/recipients/page-client";

/** Use the same recipient-management UI as Super Admin, scoped by the API to the logged-in organization. */
export default function RecipientPicker() {
  const params = useParams<{ id: string }>();
  return (
    <CampaignRecipientsPage
      organizationMode
      fixedCampaignId={params.id}
    />
  );
}
