import {
  isOptOutMessage,
  optOutContact,
} from "./contactOptOutService";

export interface InboundOptOutEvent {
  organizationId: string;
  phoneNumber: string;
  text: string;
  source: "whatsapp_cloud" | "whatsapp_qr";
}

export async function processInboundOptOut(
  event: InboundOptOutEvent,
): Promise<boolean> {

  if (!event.text || !isOptOutMessage(event.text)) {
    return false;
  }

  await optOutContact(
    event.organizationId,
    event.phoneNumber,
    "recipient_requested_unsubscribe",
    event.source,
  );

  console.info("[CONTACT OPTED OUT]", {
    organizationId: event.organizationId,
    source: event.source,
  });

  return true;
}
