import WhatsAppCampaignTabs from "./whatsapp-campaign-tabs";
import PageClient from "./page-client";

export const instant = false;

export default function Page() {
  return (
    <WhatsAppCampaignTabs active="campaigns">
      <PageClient />
    </WhatsAppCampaignTabs>
  );
}
