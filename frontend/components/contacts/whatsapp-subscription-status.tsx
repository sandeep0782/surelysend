"use client";

import type { Contact } from "@/lib/contact-api";

type SubscriptionContact = Contact;

function formatDate(value?: string | null) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      });
}

export function isWhatsAppUnsubscribed(contact: Contact) {
  return (
    contact.subscriptionEnabled === false ||
    contact.consentStatus === "opted_out" ||
    Boolean(contact.optedOutAt)
  );
}

// A local display/selection check only. Server eligibility and suppression
// checks remain authoritative.
export function hasUsableWhatsAppPermission(contact: Contact) {
  if (
    !contact.isActive ||
    isWhatsAppUnsubscribed(contact) ||
    !/^[1-9]\d{7,14}$/.test(contact.phoneNumber) ||
    contact.optedIn !== true ||
    contact.consentStatus !== "opted_in"
  ) return false;
  // A legacy administrative approval is not the original permission evidence.
  const source = contact.optInSource?.trim();

  if (!source || source === "admin_verified_existing_consent") {
    return false;
  }
  const date = contact.optedInAt;
  if (!date) return false;
  const timestamp = new Date(date).getTime();
  return Number.isFinite(timestamp) && timestamp <= Date.now();
}

export function WhatsAppSubscriptionStatus({
  contact,
}: {
  contact: SubscriptionContact;
}) {
  const optedOut = isWhatsAppUnsubscribed(contact);
  const recorded = hasUsableWhatsAppPermission(contact);

  const label = optedOut
    ? "Unsubscribed"
    : !contact.isActive
      ? "Inactive"
      : recorded
        ? "Permission recorded"
        : "Not eligible";

  const style = optedOut
    ? "bg-red-50 text-red-700"
    : recorded
      ? "bg-emerald-50 text-emerald-700"
      : "bg-gray-100 text-gray-600";

  return (
    <div className="mt-2 space-y-1 text-xs">
      <span className={
        "inline-flex rounded-full px-2 py-1 font-medium " +
        style
      }>
        {label}
      </span>

      {optedOut ? (
        <div className="space-y-1 text-gray-500">
          <div>
            Opted out: {formatDate(contact.optedOutAt)}
          </div>
          {contact.optOutReason && (
            <div>
              Reason: {contact.optOutReason.replace(/_/g, " ")}
            </div>
          )}
          {contact.optOutSource && (
            <div>
              Source: {contact.optOutSource.replace(/_/g, " ")}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
