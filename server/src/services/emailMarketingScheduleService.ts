export type MarketingSchedule = {
  frequency: "once" | "daily" | "weekly" | "monthly";
  timezone: string;
  sendTime: string;
  weekdays?: number[];
  dayOfMonth?: number;
  startAt?: Date | string | null;
  endAt?: Date | string | null;
};

function formatter(timezone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
}

function localParts(
  date: Date,
  format: Intl.DateTimeFormat
) {
  const values: Record<string, number> = {};

  for (const part of format.formatToParts(date)) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

function parseDate(value?: Date | string | null) {
  if (!value) return null;

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    throw new Error("Invalid schedule date.");
  }

  return date;
}

export function validateMarketingSchedule(
  schedule: MarketingSchedule
) {
  if (
    !["once", "daily", "weekly", "monthly"]
      .includes(schedule.frequency)
  ) {
    throw new Error("Invalid campaign frequency.");
  }

  try {
    formatter(schedule.timezone);
  } catch {
    throw new Error("Invalid schedule timezone.");
  }

  if (
    !/^([01][0-9]|2[0-3]):[0-5][0-9]$/
      .test(schedule.sendTime)
  ) {
    throw new Error("Invalid sending time.");
  }

  const start = parseDate(schedule.startAt);
  const end = parseDate(schedule.endAt);

  if (start && end && end < start) {
    throw new Error("End date cannot precede start date.");
  }

  if (schedule.frequency === "once" && !start) {
    throw new Error(
      "One-time campaigns require an execution date."
    );
  }

  if (schedule.frequency === "weekly") {
    const days = schedule.weekdays || [];

    if (
      !days.length ||
      days.some(day =>
        !Number.isInteger(day) || day < 0 || day > 6
      )
    ) {
      throw new Error(
        "Select at least one valid weekday."
      );
    }
  }

  if (schedule.frequency === "monthly") {
    const day = schedule.dayOfMonth || 1;

    if (!Number.isInteger(day) || day < 1 || day > 31) {
      throw new Error("Invalid monthly execution day.");
    }
  }
}

function resolveLocalTime(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  format: Intl.DateTimeFormat
): Date | null {
  const target = Date.UTC(
    year, month - 1, day, hour, minute, 0
  );

  const offsets = new Set<number>();

  for (const hours of [-36, -12, 0, 12, 36]) {
    const probe = new Date(target + hours * 3600000);
    const parts = localParts(probe, format);

    const local = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );

    offsets.add(local - probe.getTime());
  }

  const matches: Date[] = [];

  for (const offset of offsets) {
    const candidate = new Date(target - offset);
    const parts = localParts(candidate, format);

    if (
      parts.year === year &&
      parts.month === month &&
      parts.day === day &&
      parts.hour === hour &&
      parts.minute === minute
    ) {
      matches.push(candidate);
    }
  }

  matches.sort((a, b) => a.getTime() - b.getTime());

  return matches[0] || null;
}

export function calculateNextMarketingExecution(
  schedule: MarketingSchedule,
  after: Date = new Date()
): Date | null {
  validateMarketingSchedule(schedule);

  if (!Number.isFinite(after.getTime())) {
    throw new Error("Invalid schedule reference date.");
  }

  const start = parseDate(schedule.startAt);
  const end = parseDate(schedule.endAt);

  if (schedule.frequency === "once") {
    if (
      !start ||
      start <= after ||
      (end && start > end)
    ) {
      return null;
    }

    return start;
  }

  const format = formatter(schedule.timezone);

  const lowerBound = new Date(Math.max(
    after.getTime() + 1,
    start?.getTime() || 0
  ));

  if (end && lowerBound > end) return null;

  const local = localParts(lowerBound, format);

  const calendarStart = Date.UTC(
    local.year,
    local.month - 1,
    local.day
  );

  const [hour, minute] =
    schedule.sendTime.split(":").map(Number);

  const weekdays = new Set(schedule.weekdays || []);

  for (let offset = 0; offset <= 370; offset++) {
    const calendar = new Date(
      calendarStart + offset * 86400000
    );

    const year = calendar.getUTCFullYear();
    const month = calendar.getUTCMonth() + 1;
    const day = calendar.getUTCDate();

    if (
      schedule.frequency === "weekly" &&
      !weekdays.has(calendar.getUTCDay())
    ) {
      continue;
    }

    if (schedule.frequency === "monthly") {
      const lastDay = new Date(
        Date.UTC(year, month, 0)
      ).getUTCDate();

      const targetDay = Math.min(
        schedule.dayOfMonth || 1,
        lastDay
      );

      if (day !== targetDay) continue;
    }

    const candidate = resolveLocalTime(
      year,
      month,
      day,
      hour,
      minute,
      format
    );

    if (!candidate || candidate < lowerBound) {
      continue;
    }

    if (end && candidate > end) return null;

    return candidate;
  }

  return null;
}

export function marketingExecutionKey(
  scheduledFor: Date
): string {
  if (!Number.isFinite(scheduledFor.getTime())) {
    throw new Error("Invalid execution date.");
  }

  return "scheduled:" + scheduledFor.toISOString();
}
