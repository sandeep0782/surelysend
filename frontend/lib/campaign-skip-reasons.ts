const reasons: Record<string, string> = {
  RECIPIENT_OPTED_OUT: "Recipient opted out",
  CONTACT_NOT_FOUND: "Contact not found",
  CONTACT_INACTIVE: "Contact is inactive",
  CONSENT_NOT_ESTABLISHED: "Messaging permission not established",
  CAMPAIGN_CONSENT_NOT_VALID: "Campaign permission is invalid",
  MASTER_CONTACT_CONSENT_NOT_VALID: "Contact permission is invalid",
  QR_RECIPIENT_NOT_AUTHORIZED: "QR recipient is not authorized",
  CAMPAIGN_NOT_ACTIVE: "Campaign is not active",
  CAMPAIGN_RUN_NOT_ACTIVE: "Campaign run is not active",
  QR_RECIPIENT_COUNT_INVALID: "QR recipient count is invalid",
  INVALID_ORGANIZATION: "Invalid organization",
  INVALID_PHONE: "Invalid phone number",
};

export function formatCampaignSkipReason(
  value?: string | null
): string {
  if (!value) return "—";
  return reasons[value] || value;
}
