import {
  encryptMetaAppSecret,
  decryptMetaAppSecret,
  metaSecretContext,
} from "./metaCredentialService";

type ConnectionIdentity = {
  organization: unknown;
  metaAppId: string;
  webhookKey: string;
};

function discoveryContext(
  connection: ConnectionIdentity,
): string {
  return metaSecretContext(
    String(connection.organization),
    connection.metaAppId,
    connection.webhookKey,
  ) + ":discovery-token";
}

export function encryptDiscoveryToken(
  token: string,
  connection: ConnectionIdentity,
) {
  const encrypted = encryptMetaAppSecret(
    token,
    discoveryContext(connection),
  );

  return {
    discoveryTokenEncrypted: encrypted.appSecretEncrypted,
    discoveryTokenIv: encrypted.appSecretIv,
    discoveryTokenAuthTag: encrypted.appSecretAuthTag,
    discoveryTokenUpdatedAt: new Date(),
  };
}

export function decryptDiscoveryToken(
  connection: ConnectionIdentity & {
    discoveryTokenEncrypted?: string;
    discoveryTokenIv?: string;
    discoveryTokenAuthTag?: string;
  },
): string {
  if (
    !connection.discoveryTokenEncrypted ||
    !connection.discoveryTokenIv ||
    !connection.discoveryTokenAuthTag
  ) {
    throw new Error("Meta discovery token is not configured.");
  }

  return decryptMetaAppSecret(
    {
      appSecretEncrypted: connection.discoveryTokenEncrypted,
      appSecretIv: connection.discoveryTokenIv,
      appSecretAuthTag: connection.discoveryTokenAuthTag,
    },
    discoveryContext(connection),
  );
}
