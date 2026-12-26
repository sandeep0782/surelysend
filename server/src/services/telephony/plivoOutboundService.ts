import { plivoRequest } from "./plivoApiClient.js";

interface PlivoOutboundInput {
  callId: string;
  to: string;
  maxDurationSeconds: number;
  campaignPilot?: boolean;
}

interface PlivoCreateCallResponse {
  api_id: string;
  message: string;
  request_uuid: string;
}

export async function createPlivoOutboundCall(
  input: PlivoOutboundInput
): Promise<PlivoCreateCallResponse> {
  if (
    process.env.VOICE_TELEPHONY_ENABLED !== "true" ||
    process.env.VOICE_TELEPHONY_LIVE_ENABLED !== "true" ||
    process.env.PLIVO_LIVE_TEST_ENABLED !== "true"
  ) {
    throw new Error("Live Plivo test calls are disabled.");
  }

  const from = process.env.PLIVO_FROM_NUMBER?.trim();
  const allowedNumber =
    process.env.PLIVO_TEST_TO_NUMBER?.trim();

  const publicBaseUrl =
    process.env.PLIVO_PUBLIC_BASE_URL?.trim();

  if (!from || !/^\+91[0-9]{10}$/.test(from)) {
    throw new Error("Invalid Plivo caller number.");
  }

  if (!/^\+91[0-9]{10}$/.test(input.to)) {
    throw new Error("Invalid Indian destination number.");
  }

  if (input.campaignPilot) {
    if (
      process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED !== "true" ||
      process.env.VOICE_TELEPHONE_CAMPAIGNS_ENABLED !== "true"
    ) {
      throw new Error("Live telephone campaigns are disabled.");
    }
  } else if (!allowedNumber || input.to !== allowedNumber) {
    throw new Error("Destination is not authorized for individual testing.");
  }

  if (!/^[a-f0-9]{24}$/i.test(input.callId)) {
    throw new Error("Invalid call reference.");
  }

  if (
    !Number.isInteger(input.maxDurationSeconds) ||
    input.maxDurationSeconds < 30 ||
    input.maxDurationSeconds > 60
  ) {
    throw new Error("Test calls must be between 30 and 60 seconds.");
  }

  if (publicBaseUrl !== "https://surelysend.com") {
    throw new Error("Invalid Plivo public callback URL.");
  }

  const callbackBase =
    publicBaseUrl + "/api/plivo/webhooks";

  const query =
    "?callId=" + encodeURIComponent(input.callId);

  const result = await plivoRequest<PlivoCreateCallResponse>(
    "Call/",
    "POST",
    {
      from,
      to: input.to,
      answer_url: callbackBase + "/answer" + query,
      answer_method: "POST",
      ring_url: callbackBase + "/ring" + query,
      ring_method: "POST",
      hangup_url: callbackBase + "/hangup" + query,
      hangup_method: "POST",
      time_limit: input.maxDurationSeconds,
    }
  );

  if (
    typeof result?.request_uuid !== "string" ||
    !result.request_uuid.trim()
  ) {
    throw new Error("Plivo call submission result is uncertain.");
  }

  return result;
}
