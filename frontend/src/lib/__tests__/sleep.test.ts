import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SLEEP_SCHEDULE,
  buildLocalSleepCurve,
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

test("buildLocalSleepCurve honors pre_cool_minutes and yields energy savings", () => {
  const shortPreCool = buildLocalSleepCurve(
    {
      ...DEFAULT_SLEEP_SCHEDULE,
      initial_temp_c: 19,
      pre_cool_minutes: 30,
      outdoor_temp: 28,
      humidity: 80,
      ac_power_pk: 1.0,
      electricity_rate_per_kwh: 1444.7,
    },
    0,
  );
  const longPreCool = buildLocalSleepCurve(
    {
      ...DEFAULT_SLEEP_SCHEDULE,
      initial_temp_c: 19,
      pre_cool_minutes: 120,
      outdoor_temp: 28,
      humidity: 80,
      ac_power_pk: 1.0,
      electricity_rate_per_kwh: 1444.7,
    },
    0,
  );

  assert.equal(shortPreCool.duration_hours, 7.5);
  assert.equal(shortPreCool.points[0].phase, "onset");
  assert.equal(shortPreCool.points[0].target_setpoint, 19);
  assert.equal(shortPreCool.points[0].power_pct, 100);
  assert.equal(shortPreCool.points[shortPreCool.points.length - 1].phase, "wake");
  assert.ok(shortPreCool.points[shortPreCool.points.length - 1].power_pct < 100);
  assert.ok(
    shortPreCool.savings_vs_constant_initial_idr >=
      longPreCool.savings_vs_constant_initial_idr,
  );

  // Any requested pre-cool >= schedule duration must clamp strictly < duration
  const capped = buildLocalSleepCurve(
    {
      ...DEFAULT_SLEEP_SCHEDULE,
      bedtime: "23:00",
      wake_time: "06:00",
      pre_cool_minutes: 600,
      outdoor_temp: 28,
      humidity: 80,
      ac_power_pk: 1.0,
      electricity_rate_per_kwh: 1444.7,
    },
    0,
  );
  assert.equal(capped.pre_cool_minutes, 419);
});
