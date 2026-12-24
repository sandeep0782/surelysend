const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

interface CampaignLimitsInput {
  callingWindowStart: string;
  callingWindowEnd: string;
  dailyCallLimit: number;
  callsToday: number;
  now?: Date;
}

export type CampaignLimitDecision =
  | {
      allowed: true;
    }
  | {
      allowed: false;
      reason:
        | "outside-calling-window"
        | "daily-limit-reached";
      nextExecutionAt: Date;
    };

function parseTime(value: string): number {
  if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) {
    throw new Error("Invalid calling window time.");
  }

  const [hours, minutes] = value.split(":").map(Number);

  return hours * 60 + minutes;
}

export function getISTDayBounds(now = new Date()) {
  if (!Number.isFinite(now.getTime())) {
    throw new Error("Invalid execution date.");
  }

  const shifted = new Date(
    now.getTime() + IST_OFFSET_MS
  );

  const start = new Date(
    Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate()
    ) - IST_OFFSET_MS
  );

  return {
    start,
    end: new Date(start.getTime() + DAY_MS),
  };
}

export function evaluateCampaignLimits(
  input: CampaignLimitsInput
): CampaignLimitDecision {
  const now = input.now ?? new Date();

  const startMinutes = parseTime(
    input.callingWindowStart
  );

  const endMinutes = parseTime(
    input.callingWindowEnd
  );

  if (startMinutes >= endMinutes) {
    throw new Error("Invalid campaign calling window.");
  }

  if (
    !Number.isInteger(input.dailyCallLimit) ||
    input.dailyCallLimit < 1 ||
    input.dailyCallLimit > 1000 ||
    !Number.isInteger(input.callsToday) ||
    input.callsToday < 0
  ) {
    throw new Error("Invalid campaign daily limit.");
  }

  const day = getISTDayBounds(now);

  const windowStart = new Date(
    day.start.getTime() + startMinutes * 60_000
  );

  const windowEnd = new Date(
    day.start.getTime() + endMinutes * 60_000
  );

  const tomorrowStart = new Date(
    day.end.getTime() + startMinutes * 60_000
  );

  if (input.callsToday >= input.dailyCallLimit) {
    return {
      allowed: false,
      reason: "daily-limit-reached",
      nextExecutionAt: tomorrowStart,
    };
  }

  if (now < windowStart) {
    return {
      allowed: false,
      reason: "outside-calling-window",
      nextExecutionAt: windowStart,
    };
  }

  if (now >= windowEnd) {
    return {
      allowed: false,
      reason: "outside-calling-window",
      nextExecutionAt: tomorrowStart,
    };
  }

  return { allowed: true };
}

export class CampaignDispatchDeferredError extends Error {
  constructor(
    public readonly decision: Extract<
      CampaignLimitDecision,
      { allowed: false }
    >
  ) {
    super(decision.reason);
    this.name = "CampaignDispatchDeferredError";
  }
}
