type PermissionRecord = {
  optedIn?: boolean;
  optInSource?: string | null;
  optedInAt?: Date | null;
};

export function readPermissionEvidence(
  contact: PermissionRecord,
  now = new Date()
) {
  const source = contact.optInSource?.trim();
  const date = contact.optedInAt;

  if (
    contact.optedIn !== true ||
    !source ||
    source === "admin_verified_existing_consent" ||
    !(date instanceof Date) ||
    !Number.isFinite(date.getTime()) ||
    date > now
  ) {
    return null;
  }

  return { source, date };
}

export function recordedPermissionFilter(now = new Date()): Record<string, any> {
  return {
    optedIn: true,
    optInSource: {
      $type: "string",
      $regex: /\\S/,
      $nin: ["", "admin_verified_existing_consent"],
    },
    optedInAt: {
      $type: "date",
      $lte: now,
    },
  };
}

export function activeContactPermissionFilter(
  now = new Date()
): Record<string, any> {
  return {
    ...recordedPermissionFilter(now),
    isActive: true,
    subscriptionEnabled: { $ne: false },
    consentStatus: { $ne: "opted_out" },
    optedOutAt: null,
  };
}
