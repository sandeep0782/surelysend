import { Types } from "mongoose";

import MetaAppConnection from "../models/MetaAppConnection";

import {
  decryptMetaAppSecret,
  metaSecretContext,
} from "./metaCredentialService";

import {
  verifyMetaSendingToken,
} from "./metaTokenVerificationService";

import {
  assertMetaAppEligible,
} from "./metaAppEligibilityService";

import {
  MetaVerificationError,
} from "./metaWhatsAppService";

interface AccountScope {
  organization: Types.ObjectId | string;
  metaAppConnection?: Types.ObjectId | string | null;
}

export async function assertSendingTokenOwnership(
  account: AccountScope,
  accessToken: string,
): Promise<void> {
  await assertMetaAppEligible(account);

  // Existing legacy accounts remain compatible until migration.
  if (!account.metaAppConnection) {
    return;
  }

  const connection = await MetaAppConnection.findOne({
    _id: account.metaAppConnection,
    organization: account.organization,
    isActive: true,
  }).select(
    "+appSecretEncrypted +appSecretIv +appSecretAuthTag",
  );

  if (!connection) {
    throw new MetaVerificationError(
      "Active Meta App connection not found.",
    );
  }

  try {
    const appSecret = decryptMetaAppSecret(
      {
        appSecretEncrypted: connection.appSecretEncrypted,
        appSecretIv: connection.appSecretIv,
        appSecretAuthTag: connection.appSecretAuthTag,
      },
      metaSecretContext(
        String(connection.organization),
        connection.metaAppId,
        connection.webhookKey,
      ),
    );

    await verifyMetaSendingToken({
      metaAppId: connection.metaAppId,
      appSecret,
      accessToken,
    });
  } catch {
    throw new MetaVerificationError(
      "Sending token verification failed. Check Meta App ownership, expiry and permissions.",
    );
  }
}
