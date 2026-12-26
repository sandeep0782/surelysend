import WhatsAppCampaignTabs from "../campaigns/whatsapp-campaign-tabs";
import PageClient from "./page-client";

export const instant = false;

export default function Page() {
  return (
    <WhatsAppCampaignTabs active="templates">
      <PageClient />
    </WhatsAppCampaignTabs>
  );
}
