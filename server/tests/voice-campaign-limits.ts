import assert from "node:assert/strict";

import {
  evaluateCampaignLimits,
  getISTDayBounds,
  CampaignDispatchDeferredError,
} from "../src/services/voiceCampaignLimitsService.js";

let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log("PASS:", name);
}

function evaluate(time: string, callsToday = 0) {
  return evaluateCampaignLimits({
    callingWindowStart: "10:00",
    callingWindowEnd: "18:00",
    dailyCallLimit: 100,
    callsToday,
    now: new Date(time),
  });
}

function expectDeferred(
  time: string,
  callsToday: number,
  reason: string,
  expected: string
) {
  const result = evaluate(time, callsToday);

  assert.equal(result.allowed, false);

  if (result.allowed) {
    throw new Error("Expected campaign deferral.");
  }

  assert.equal(result.reason, reason);
  assert.equal(
    result.nextExecutionAt.toISOString(),
    new Date(expected).toISOString()
  );
}

test("IST midnight boundaries", () => {
  const day = getISTDayBounds(
    new Date("2027-01-01T12:00:00+05:30")
  );

  assert.equal(
    day.start.toISOString(),
    "2026-12-31T18:30:00.000Z"
  );

  assert.equal(
    day.end.toISOString(),
    "2027-01-01T18:30:00.000Z"
  );
});

test("Before calling window", () => {
  expectDeferred(
    "2027-01-01T09:59:59+05:30",
    0,
    "outside-calling-window",
    "2027-01-01T10:00:00+05:30"
  );
});

test("Exact opening time", () => {
  assert.equal(
    evaluate("2027-01-01T10:00:00+05:30").allowed,
    true
  );
});

test("Inside calling window", () => {
  assert.equal(
    evaluate("2027-01-01T14:00:00+05:30").allowed,
    true
  );
});

test("One second before closing", () => {
  assert.equal(
    evaluate("2027-01-01T17:59:59+05:30").allowed,
    true
  );
});

test("Exact closing time", () => {
  expectDeferred(
    "2027-01-01T18:00:00+05:30",
    0,
    "outside-calling-window",
    "2027-01-02T10:00:00+05:30"
  );
});

test("Daily limit not exhausted", () => {
  assert.equal(
    evaluate("2027-01-01T12:00:00+05:30", 99).allowed,
    true
  );
});

test("Daily limit exhausted", () => {
  expectDeferred(
    "2027-01-01T12:00:00+05:30",
    100,
    "daily-limit-reached",
    "2027-01-02T10:00:00+05:30"
  );
});

test("Daily limit exceeded", () => {
  expectDeferred(
    "2027-01-01T12:00:00+05:30",
    101,
    "daily-limit-reached",
    "2027-01-02T10:00:00+05:30"
  );
});

test("Month rollover", () => {
  expectDeferred(
    "2027-01-31T20:00:00+05:30",
    0,
    "outside-calling-window",
    "2027-02-01T10:00:00+05:30"
  );
});

test("Year rollover", () => {
  expectDeferred(
    "2027-12-31T20:00:00+05:30",
    100,
    "daily-limit-reached",
    "2028-01-01T10:00:00+05:30"
  );
});

test("Invalid calling window rejected", () => {
  assert.throws(() =>
    evaluateCampaignLimits({
      callingWindowStart: "18:00",
      callingWindowEnd: "10:00",
      dailyCallLimit: 100,
      callsToday: 0,
    })
  );
});

test("Invalid daily limit rejected", () => {
  assert.throws(() =>
    evaluateCampaignLimits({
      callingWindowStart: "10:00",
      callingWindowEnd: "18:00",
      dailyCallLimit: 0,
      callsToday: 0,
    })
  );
});

test("Invalid date rejected", () => {
  assert.throws(() => getISTDayBounds(new Date("invalid")));
});

test("Negative call count rejected", () => {
  assert.throws(() =>
    evaluate("2027-01-01T12:00:00+05:30", -1)
  );
});

test("Dispatch deferral error preserves decision", () => {
  const result = evaluate(
    "2027-01-01T12:00:00+05:30",
    100
  );

  if (result.allowed) {
    throw new Error("Expected deferral.");
  }

  const error = new CampaignDispatchDeferredError(result);

  assert.equal(error.decision.reason, "daily-limit-reached");
  assert.equal(error.name, "CampaignDispatchDeferredError");
  assert.equal(
    error.decision.nextExecutionAt.toISOString(),
    "2027-01-02T04:30:00.000Z"
  );
});

console.log(`\n${passed}/16 calling limit tests passed.`);
