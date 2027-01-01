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

export function WhatsAppSubscriptionStatus({
  contact,
}: {
  contact: SubscriptionContact;
}) {
  const optedOut =
    contact.subscriptionEnabled === false ||
    contact.consentStatus === "opted_out" ||
    Boolean(contact.optedOutAt);

  const initialized =
    contact.subscriptionEnabled === true;

  const label = optedOut
    ? "Opted out"
    : initialized
      ? "Subscription enabled"
      : "Legacy contact";

  const style = optedOut
    ? "bg-red-50 text-red-700"
    : initialized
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
      ) : (
        <div className="space-y-1 text-gray-500">
          {contact.subscriptionStartedAt && (
            <div>
              Since: {formatDate(contact.subscriptionStartedAt)}
            </div>
          )}
          <div>
            {contact.optedIn
              ? "Permission recorded"
              : "Permission not established"}
          </div>
        </div>
      )}
    </div>
  );
}
