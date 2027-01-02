"use client";

import type { Contact } from "@/lib/contact-api";

export type PermissionForm = {
  status: "unchanged" | "in" | "out";
  source: string;
  date: string;
};

export const emptyPermission: PermissionForm = {
  status: "unchanged",
  source: "",
  date: "",
};

export function permissionPayload(value: PermissionForm) {
  if (value.status === "unchanged") return {};
  if (value.status === "out") return { withdrawWhatsAppPermission: true as const };

  return {
    optedIn: true,
    optInSource: "manual_admin_confirmation",
    optedInAt: new Date().toISOString(),
  };
}

export function ContactPermission({
  value,
  onChange,
  contact,
  disabled = false,
}: {
  value: PermissionForm;
  onChange: (value: PermissionForm) => void;
  contact?: Contact | null;
  disabled?: boolean;
}) {
  const blocked = Boolean(contact && (
    contact.subscriptionEnabled === false ||
    contact.consentStatus === "opted_out" ||
    contact.optedOutAt ||
    !contact.isActive
  ));

  const current = blocked
    ? "Opted-out or inactive"
    : contact?.consentStatus === "opted_in"
      ? "Opted-in"
      : "Not recorded";

  return (
    <fieldset
      disabled={disabled}
      className="my-4 space-y-3 rounded-lg border p-4"
    >
      <legend className="px-2 text-sm font-semibold">
        WhatsApp subscription
      </legend>

      <p className="text-xs text-gray-500">
        Current status: {current}
      </p>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value.status === "in"}
          disabled={blocked}
          onChange={e => onChange({
            ...value,
            status: e.target.checked ? "in" : "unchanged",
          })}
        />
        Opted-in (recipient has agreed)
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value.status === "out"}
          onChange={e => onChange({
            ...value,
            status: e.target.checked ? "out" : "unchanged",
          })}
        />
        Opted-out / withdraw permission
      </label>

      <p className="text-xs text-gray-500">
        Tick Opted-in only when the recipient has agreed. Your confirmation time is recorded automatically. Leave both unchecked to preserve the existing status.
        Opted-out stops WhatsApp messaging for this number in this organization. Email and voice preferences are unchanged. Unsubscribed recipients remain protected.
      </p>
    </fieldset>
  );
}
