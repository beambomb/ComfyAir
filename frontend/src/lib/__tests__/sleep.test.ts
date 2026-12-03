import assert from "node:assert/strict";
import test from "node:test";
import {
  computeSleepDebt,
  computeSleepDurationMinutes,
  suggestBedtimeForTarget,
} from "../sleep";

test("computeSleepDurationMinutes wraps correctly across midnight", () => {
  assert.equal(computeSleepDurationMinutes("22:30", "06:00"), 450);
  assert.equal(computeSleepDurationMinutes("23:15", "06:15"), 420);
  assert.equal(computeSleepDurationMinutes("22:00", "22:00"), 480);
  assert.equal(computeSleepDurationMinutes("01:00", "07:30"), 390);
});

test("suggestBedtimeForTarget calculates earlier bedtime cleanly", () => {
  assert.equal(suggestBedtimeForTarget("06:00", 8.0), "22:00");
  assert.equal(suggestBedtimeForTarget("06:30", 7.5), "23:00");
});

test("computeSleepDebt reports weekly debt and status labels directly from planned duration", () => {
  const optimal = computeSleepDebt(8.0, 8.0, 8.0);
  assert.equal(optimal.weekly_sleep_debt_hours, 0);
  assert.equal(optimal.status_label, "Optimal Rhythm");
  assert.equal(optimal.sleep_score, 100);

  const shortSleep = computeSleepDebt(6.5, 8.0, 6.5);
  assert.equal(shortSleep.weekly_sleep_debt_hours, 10.5);
  assert.equal(shortSleep.status_label, "Short Sleep");
  assert.ok(shortSleep.sleep_score < 85);
});
