import { Types } from "mongoose";
import MetaAppConnection from "../models/MetaAppConnection";
import { assertMetaAppEligible } from "./metaAppEligibilityService";
import { decryptDiscoveryToken } from "./metaDiscoveryCredentialService";

export async function resolveMetaDiscoveryAccess(
  organizationId: string,
  metaAppConnectionId: string,
): Promise<string> {
  if (
    typeof organizationId !== "string" ||
    typeof metaAppConnectionId !== "string" ||
    !Types.ObjectId.isValid(organizationId) ||
    !Types.ObjectId.isValid(metaAppConnectionId)
  ) {
    throw new Error("Invalid organization or Meta App connection.");
  }

  await assertMetaAppEligible({
    organization: organizationId,
    metaAppConnection: metaAppConnectionId,
  });

  const connection = await MetaAppConnection.findOne({
    _id: metaAppConnectionId,
    organization: organizationId,
    isActive: true,
  }).select(
    "+discoveryTokenEncrypted " +
    "+discoveryTokenIv " +
    "+discoveryTokenAuthTag",
  );

  if (!connection) {
    throw new Error("Active Meta App connection not found.");
  }

  return decryptDiscoveryToken(connection);
}
