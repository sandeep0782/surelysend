import {
  type TelephonyProvider,
  type TelephonyProviderName,
} from "./telephonyTypes.js";

import {
  mockTelephonyProvider,
} from "./mockTelephonyProvider.js";

const providers = new Map<
  TelephonyProviderName,
  TelephonyProvider
>();

providers.set("mock", mockTelephonyProvider);

export function getTelephonyConfig() {
  const provider = (
    process.env.VOICE_TELEPHONY_PROVIDER || "mock"
  ).trim().toLowerCase();

  return {
    enabled:
      process.env.VOICE_TELEPHONY_ENABLED === "true",

    provider,

    liveCallingEnabled:
      process.env.VOICE_TELEPHONY_LIVE_ENABLED === "true",
  };
}

export function getTelephonyProvider(
  requestedProvider?: TelephonyProviderName
): TelephonyProvider {

  const config = getTelephonyConfig();

  if (!config.enabled) {
    throw new Error("Voice telephony is disabled.");
  }

  const name = (
    requestedProvider || config.provider
  ) as TelephonyProviderName;

  const provider = providers.get(name);

  if (!provider) {
    throw new Error(
      "Telephony provider is not configured: " + name
    );
  }

  if (
    !provider.capabilities.simulated &&
    !config.liveCallingEnabled
  ) {
    throw new Error("Live telephone calling is disabled.");
  }

  return provider;
}

export function listTelephonyProviders() {
  const config = getTelephonyConfig();

  return Array.from(providers.values()).map(provider => ({
    name: provider.name,
    capabilities: { ...provider.capabilities },
    selected: provider.name === config.provider,
    available:
      config.enabled &&
      (
        provider.capabilities.simulated ||
        config.liveCallingEnabled
      ),
  }));
}
