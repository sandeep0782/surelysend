import { Types } from "mongoose";
import MetaAppConnection from "../models/MetaAppConnection";
import { Organization } from "../models/Organization";

type AccountScope = {
  organization: Types.ObjectId | string;
  metaAppConnection?: Types.ObjectId | string | null;
};

export class MetaAppEligibilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetaAppEligibilityError";
  }
}

export async function assertMetaAppEligible(
  account: AccountScope,
): Promise<void> {
  const organization = await Organization.exists({
    _id: account.organization,
    status: "active",
  });

  if (!organization) {
    throw new MetaAppEligibilityError(
      "Organization is inactive or unavailable.",
    );
  }

  // Temporary compatibility for legacy accounts.
  if (!account.metaAppConnection) {
    return;
  }

  const connection = await MetaAppConnection.exists({
    _id: account.metaAppConnection,
    organization: account.organization,
    isActive: true,
  });

  if (!connection) {
    throw new MetaAppEligibilityError(
      "Meta App connection is inactive or invalid.",
    );
  }
}
