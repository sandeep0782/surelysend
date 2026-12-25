import VoiceCall from "../../models/VoiceCall.js";
import { createPlivoOutboundCall } from "./plivoOutboundService.js";
import { PlivoApiError } from "./plivoApiClient.js";

export async function dispatchPlivoTestCall(
  organizationId: string,
  callId: string
) {
  if (
    process.env.VOICE_TELEPHONY_ENABLED !== "true" ||
    process.env.VOICE_TELEPHONY_LIVE_ENABLED !== "true" ||
    process.env.PLIVO_LIVE_TEST_ENABLED !== "true"
  ) {
    throw new Error("Live Plivo test calls are disabled.");
  }

  for (const id of [organizationId, callId]) {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw new Error("Invalid call reference.");
    }
  }

  const destination = process.env.PLIVO_TEST_TO_NUMBER?.trim();
  const caller = process.env.PLIVO_FROM_NUMBER?.trim();

  if (!destination || !caller) {
    throw new Error("Plivo test numbers are not configured.");
  }

  const filter = {
    _id: callId,
    organization: organizationId,
    telephonyProvider: "plivo",
    simulated: false,
    campaign: null,
    run: null,
    runRecipient: null,
    direction: "outbound",
    toNumber: destination,
    fromNumber: caller,
  };

  let call;

  try {
    call = await VoiceCall.findOneAndUpdate(
    {
      ...filter,
      status: "queued",
      dispatchStatus: "pending",
      liveTestLock: "",
      providerRequestId: "",
      providerCallId: "",
      maxDurationSeconds: { $gte: 30, $lte: 60 },
    },
    {
      $set: {
        dispatchStatus: "dispatching",
        liveTestLock: "plivo-live-test",
        dispatchStartedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    }
    );
  } catch (error) {
    const duplicate = error as {
      code?: number;
      keyPattern?: Record<string, unknown>;
    };

    if (
      duplicate.code === 11000 &&
      duplicate.keyPattern?.liveTestLock
    ) {
      throw new Error(
        "Another live Plivo test is active or awaiting reconciliation."
      );
    }

    throw error;
  }

  if (!call) {
    const existing = await VoiceCall.findOne(filter);

    if (!existing) {
      throw new Error("Authorized Plivo test call not found.");
    }

    return existing;
  }

  try {
    const result = await createPlivoOutboundCall({
      callId: String(call._id),
      to: call.toNumber,
      maxDurationSeconds: call.maxDurationSeconds,
    });

    await VoiceCall.updateOne(
      {
        ...filter,
        dispatchStatus: "dispatching",
      },
      {
        $set: {
          providerRequestId: result.request_uuid,
          dispatchStatus: "accepted",
        },
      },
      { runValidators: true }
    );

    await VoiceCall.updateOne(
      {
        ...filter,
        status: "queued",
        dispatchStatus: "accepted",
      },
      {
        $set: {
          status: "initiated",
          initiatedAt: new Date(),
        },
      }
    );
  } catch (error) {
    const rejected =
      error instanceof PlivoApiError &&
      [400, 401, 403, 404, 422].includes(error.status);

    await VoiceCall.updateOne(
      {
        ...filter,
        dispatchStatus: "dispatching",
      },
      {
        $set: {
          dispatchStatus: rejected ? "rejected" : "uncertain",
          errorCode: rejected
            ? "PLIVO_REQUEST_REJECTED"
            : "PLIVO_DISPATCH_UNCERTAIN",
          errorMessage: rejected
            ? "Plivo rejected the call request."
            : "Call submission requires reconciliation. Do not retry.",
        },
      }
    );

    if (rejected) {
      await VoiceCall.updateOne(
        {
          ...filter,
          dispatchStatus: "rejected",
          status: "queued",
        },
        {
          $set: {
            status: "failed",
            liveTestLock: "",
            endedAt: new Date(),
          },
        }
      );
    }

    throw new Error(
      rejected
        ? "Plivo rejected the call request."
        : "Call submission is uncertain. Automatic retry is disabled."
    );
  }

  return VoiceCall.findOne(filter);
}
