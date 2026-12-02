import assert from "node:assert/strict";
import test from "node:test";
import {
  AC_POWER_OPTIONS,
  ENERGY,
  PERIODS,
  adaptiveSetpoint,
  clampOutdoor,
  computeHeatIndexC,
  formatKwh,
  formatPercent,
  formatRupiah,
  localRecommendation,
  monthlyBill,
  pythonRound,
  savingsPercent,
  snapHumidity,
} from "../comfort";

test("clampOutdoor and snapHumidity enforce valid bounds and steps", () => {
  assert.equal(clampOutdoor(10), 15);
  assert.equal(clampOutdoor(45), 40);
  assert.equal(clampOutdoor(29.6), 30);

  assert.equal(snapHumidity(20), 30);
  assert.equal(snapHumidity(105), 100);
  assert.equal(snapHumidity(73), 75);
  assert.equal(snapHumidity(72), 70);
});

test("pythonRound uses banker half-to-even rounding", () => {
  assert.equal(pythonRound(24.5), 24);
  assert.equal(pythonRound(25.5), 26);
  assert.equal(pythonRound(24.6), 25);
  assert.equal(pythonRound(24.4), 24);
});

test("computeHeatIndexC covers Steadman and Rothfusz regimes with clamped humidity", () => {
  const mild = computeHeatIndexC(24, 60);
  assert.ok(mild > 23 && mild < 26);

  const hotHumid = computeHeatIndexC(34, 85);
  assert.ok(hotHumid > 45);

  assert.equal(computeHeatIndexC(30, -10), computeHeatIndexC(30, 0));
  assert.equal(computeHeatIndexC(30, 150), computeHeatIndexC(30, 100));
});

test("adaptiveSetpoint respects mode ordering, climate offsets, personal bias, and 18-27 clamp", () => {
  const eco = adaptiveSetpoint(30, "ECO", 70);
  const sleep = adaptiveSetpoint(30, "SLEEP", 70);
  const comfort = adaptiveSetpoint(30, "COMFORT", 70);

  assert.equal(eco, 26);
  assert.equal(sleep, 25);
  assert.equal(comfort, 24);
  assert.ok(eco > sleep && sleep > comfort);

  // High humidity (>70%) and outdoor heat (>30C) lower setpoint
  assert.ok(adaptiveSetpoint(30, "SLEEP", 95) < sleep);
  assert.ok(adaptiveSetpoint(36, "SLEEP", 70) < sleep);

  // Clamp bounds 18..27 matching backend ml_service
  assert.equal(adaptiveSetpoint(38, "COMFORT", 95, -8), 18);
  assert.equal(adaptiveSetpoint(22, "ECO", 50, 4), 27);
});

test("savingsPercent computes expected saving vs 20C baseline", () => {
  assert.equal(savingsPercent(18), 0);
  assert.equal(savingsPercent(20), 0);
  assert.equal(savingsPercent(24), 26);
  assert.equal(savingsPercent(25), 32.5);
  assert.equal(savingsPercent(26), 39);
});

test("localRecommendation packages fallback prediction and bias consistently", () => {
  const rec = localRecommendation(30, "SLEEP", 75, -1);
  assert.equal(rec.source, "fallback");
  assert.equal(rec.modelUsed, "ASHRAE 55 Lokal");
  assert.equal(rec.personalBiasC, -1);
  assert.equal(rec.setpoint, adaptiveSetpoint(30, "SLEEP", 75, -1));
  assert.equal(rec.savingsPercent, savingsPercent(rec.setpoint));
  assert.equal(rec.heatIndexC, computeHeatIndexC(30, 75));
});

test("monthlyBill computes baseline, optimized usage, and Rupiah savings accurately", () => {
  const bill = monthlyBill(
    32.5,
    ENERGY.nightsPerMonth,
    ENERGY.acPowerKw,
    ENERGY.tariffPerKwh,
    ENERGY.hoursPerNight,
  );
  assert.equal(bill.baselineKwh, 192);
  assert.equal(Math.round(bill.optimizedKwh * 10) / 10, 129.6);
  assert.equal(bill.savedRp, bill.baselineRp - bill.optimizedRp);
  assert.ok(bill.savedRp > 0);

  const zeroSavings = monthlyBill(0, PERIODS[0].nights, AC_POWER_OPTIONS[0].kw);
  assert.equal(zeroSavings.savedRp, 0);
  assert.equal(zeroSavings.optimizedKwh, zeroSavings.baselineKwh);
});

test("Indonesian formatters render Rupiah, percent, and kWh cleanly", () => {
  assert.equal(formatRupiah(90149), "Rp90.149");
  assert.equal(formatPercent(32.5), "32,5%");
  assert.equal(formatKwh(129.6), "129,6 kWh");
});
