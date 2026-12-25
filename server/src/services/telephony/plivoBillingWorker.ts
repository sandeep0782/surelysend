import { Types } from "mongoose";
import VoiceCall from "../../models/VoiceCall.js";
import { plivoRequest, PlivoApiError } from "./plivoApiClient.js";

interface PlivoCDR {
  call_uuid?: string;
  call_direction?: string;
  from_number?: string;
  to_number?: string;
  billed_duration?: number;
  total_amount?: string;
  total_rate?: string;
  currency?: string;
}

const terminalStatuses = [
  "completed", "failed", "cancelled", "busy", "no-answer",
];

const maxAttempts = 6;
const retryMinutes = [1, 2, 5, 15, 60, 180];

let started = false;
let running = false;

function normalizePhone(value?: string) {
  return typeof value === "string"
    ? value.trim().replace(/^\+/, "")
    : "";
}

function decimal(value: unknown): string | null {
  return typeof value === "string" &&
    /^\d{1,12}(?:\.\d{1,12})?$/.test(value)
    ? value
    : null;
}

class BillingValidationError extends Error {}

async function reconcileOne(currency: string) {
  const now = new Date();

  const call = await VoiceCall.findOneAndUpdate(
    {
      telephonyProvider: "plivo",
      simulated: false,
      status: { $in: terminalStatuses },
      providerCallId: { $gt: "" },
      providerCost: null,
      billingStatus: { $nin: ["synced", "failed"] },
      endedAt: {
        $lte: new Date(now.getTime() - 30000),
        $gte: new Date(now.getTime() - 90 * 86400000),
      },
      $and: [
        {
          $or: [
            { billingAttempts: { $exists: false } },
            { billingAttempts: { $lt: maxAttempts } },
          ],
        },
        {
          $or: [
            { billingNextAttemptAt: null },
            { billingNextAttemptAt: { $lte: now } },
          ],
        },
      ],
    },
    {
      $set: {
        billingStatus: "syncing",
        billingLastAttemptAt: now,
        billingNextAttemptAt: new Date(now.getTime() + 300000),
      },
      $inc: { billingAttempts: 1 },
    },
    {
      sort: { endedAt: 1 },
      returnDocument: "after",
      runValidators: true,
    }
  );

  if (!call) return "empty";

  const filter = {
    _id: call._id,
    organization: call.organization,
    providerCallId: call.providerCallId,
    providerCost: null,
    billingStatus: "syncing",
    billingLastAttemptAt: now,
  };

  try {
    if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(call.providerCallId)) {
      throw new BillingValidationError("INVALID_CALL_UUID");
    }

    const cdr = await plivoRequest<PlivoCDR>(
      `Call/${call.providerCallId}/`
    );

    if (
      cdr.call_uuid?.toLowerCase() !== call.providerCallId.toLowerCase() ||
      cdr.call_direction !== call.direction ||
      normalizePhone(cdr.from_number) !== normalizePhone(call.fromNumber) ||
      normalizePhone(cdr.to_number) !== normalizePhone(call.toNumber)
    ) {
      throw new BillingValidationError("CDR_IDENTITY_MISMATCH");
    }

    if (cdr.currency && cdr.currency.toUpperCase() !== currency) {
      throw new BillingValidationError("BILLING_CURRENCY_MISMATCH");
    }

    const amount = decimal(cdr.total_amount);
    const rate = decimal(cdr.total_rate);
    const billed = cdr.billed_duration;

    if (
      amount === null ||
      typeof billed !== "number" ||
      !Number.isSafeInteger(billed) ||
      billed < 0
    ) {
      throw new BillingValidationError("INVALID_CDR_BILLING");
    }

    await VoiceCall.updateOne(
      filter,
      {
        $set: {
          billableSeconds: billed,
          providerCost: Types.Decimal128.fromString(amount),
          providerRate: rate === null
            ? null
            : Types.Decimal128.fromString(rate),
          currency,
          billingStatus: "synced",
          billingReconciledAt: new Date(),
          billingNextAttemptAt: null,
          billingErrorCode: "",
        },
      },
      { runValidators: true }
    );

    console.log("[PLIVO BILLING] Call charge synchronized.");
    return "continue";

  } catch (error) {
    const permanent = error instanceof BillingValidationError;
    const attempts = call.billingAttempts || 1;
    const exhausted = attempts >= maxAttempts;

    const errorCode = permanent
      ? error.message
      : error instanceof PlivoApiError
        ? `PLIVO_HTTP_${error.status}`
        : "BILLING_REQUEST_FAILED";

    const providerBlocked =
      error instanceof PlivoApiError &&
      [401, 403, 429].includes(error.status);

    const minutes = providerBlocked
      ? 60
      : retryMinutes[Math.min(attempts - 1, retryMinutes.length - 1)];

    await VoiceCall.updateOne(
      filter,
      {
        $set: {
          billingStatus: permanent || exhausted ? "failed" : "pending",
          billingErrorCode: errorCode,
          billingNextAttemptAt: permanent || exhausted
            ? null
            : new Date(Date.now() + minutes * 60000),
        },
      }
    );

    console.warn("[PLIVO BILLING]", errorCode);

    return providerBlocked ? "stop" : "continue";
  }
}

export function startPlivoBillingWorker() {
  if (started) return;

  const currency = process.env.PLIVO_BILLING_CURRENCY?.trim().toUpperCase();

  if (
    process.env.PLIVO_BILLING_ENABLED !== "true" ||
    !currency ||
    !["USD", "INR"].includes(currency)
  ) {
    console.log("[PLIVO BILLING] Disabled until billing currency is configured.");
    return;
  }

  if (!process.env.PLIVO_AUTH_ID || !process.env.PLIVO_AUTH_TOKEN) {
    console.warn("[PLIVO BILLING] Credentials are missing.");
    return;
  }

  started = true;

  async function tick() {
    if (running) return;
    running = true;

    try {
      await VoiceCall.updateMany(
        {
          telephonyProvider: "plivo",
          simulated: false,
          providerCost: null,
          billingStatus: "syncing",
          billingAttempts: { $gte: maxAttempts },
          billingNextAttemptAt: { $lte: new Date() },
        },
        {
          $set: {
            billingStatus: "failed",
            billingErrorCode: "BILLING_ATTEMPTS_EXHAUSTED",
            billingNextAttemptAt: null,
          },
        }
      );

      for (let i = 0; i < 5; i += 1) {
        const result = await reconcileOne(currency!);
        if (result !== "continue") break;
      }
    } catch {
      console.error("[PLIVO BILLING] Reconciliation worker error.");
    } finally {
      running = false;
    }
  }

  console.log("[PLIVO BILLING] Worker started.", { currency });

  void tick();
  setInterval(() => void tick(), 60000).unref();
}
