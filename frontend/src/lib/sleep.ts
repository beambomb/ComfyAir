import { adaptiveSetpoint, pythonRound } from "./comfort";

export type SleepPhase = "onset" | "deep" | "rem" | "wake";

export type SleepCurvePoint = {
  offset_minutes: number;
  time_label: string;
  phase: SleepPhase;
  phase_label: string;
  target_setpoint: number;
  smooth_temp_c: number;
  power_pct: number;
  estimated_watts: number;
};

export type SleepDebtSummary = {
  planned_duration_hours: number;
  daily_need_hours: number;
  nightly_delta_hours: number;
  weekly_sleep_debt_hours: number;
  recovery_nights_needed: number;
  status_label: string;
  sleep_score: number;
  advice: string;
};

export type SleepScheduleConfig = {
  bedtime: string;
  wake_time: string;
  initial_temp_c: number;
  pre_cool_minutes: number;
  target_sleep_hours: number;
  recent_avg_sleep_hours: number;
  schedule_enabled: boolean;
  updated_at?: string | null;
};

export type SleepCurveRequest = SleepScheduleConfig & {
  outdoor_temp: number;
  humidity: number;
  ac_power_pk: number;
  electricity_rate_per_kwh: number;
};

export type SleepCurveResult = {
  bedtime: string;
  wake_time: string;
  duration_hours: number;
  initial_temp_c: number;
  pre_cool_minutes: number;
  peak_setpoint_c: number;
  ml_model_used: string;
  personal_bias_c: number;
  schedule_enabled: boolean;
  points: SleepCurvePoint[];
  savings_vs_constant_initial_kwh: number;
  savings_vs_constant_initial_idr: int_or_num;
  savings_vs_constant_initial_pct: number;
  sleep_debt: SleepDebtSummary;
  automation_mode: string;
  source?: "api" | "fallback";
};

type int_or_num = number;

export const DEFAULT_SLEEP_SCHEDULE: SleepScheduleConfig = {
  bedtime: "22:30",
  wake_time: "06:00",
  initial_temp_c: 20,
  pre_cool_minutes: 45,
  target_sleep_hours: 8.0,
  recent_avg_sleep_hours: 7.5,
  schedule_enabled: true,
};

function parseHhmm(value: string): number {
  const [hhRaw, mmRaw] = value.split(":");
  const hh = Number(hhRaw);
  const mm = Number(mmRaw);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return 22 * 60 + 30;
  return (((hh % 24) + 24) % 24) * 60 + (((mm % 60) + 60) % 60);
}

function formatMinutes(totalMinutes: number, sep: "." | ":" = "."): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const mm = String(wrapped % 60).padStart(2, "0");
  return `${hh}${sep}${mm}`;
}

export function suggestBedtimeForTarget(wakeTime: string, targetHours: number): string {
  const wakeMin = parseHhmm(wakeTime);
  const targetMin = Math.round(targetHours * 60);
  return formatMinutes(wakeMin - targetMin, ":");
}

export function computeSleepDurationMinutes(bedtime: string, wakeTime: string): number {
  const start = parseHhmm(bedtime);
  const end = parseHhmm(wakeTime);
  const diff = (((end - start) % 1440) + 1440) % 1440;
  if (diff === 0) return 480;
  return Math.max(60, Math.min(960, diff));
}

export function computeSleepDebt(
  plannedHours: number,
  targetSleepHours: number,
  recentAvgSleepHours: number = plannedHours,
): SleepDebtSummary {
  const dailyNeed = Math.round(targetSleepHours * 10) / 10;
  const planned = Math.round(plannedHours * 100) / 100;
  const nightlyDelta = Math.round((planned - dailyNeed) * 100) / 100;

  const recentDeficit = Math.max(0, dailyNeed - recentAvgSleepHours);
  const weeklyDebt = Math.round(recentDeficit * 7 * 10) / 10;

  let recoveryNights = 0;
  if (weeklyDebt > 0) {
    recoveryNights =
      nightlyDelta > 0.25
        ? Math.ceil(weeklyDebt / nightlyDelta)
        : Math.ceil(weeklyDebt / 0.75);
  }

  const durationPenalty = Math.max(0, dailyNeed - planned) * 18;
  const surplusPenalty = Math.max(0, planned - dailyNeed - 1.5) * 6;
  const sleepScore = Math.max(
    35,
    Math.min(100, Math.round(100 - durationPenalty - surplusPenalty)),
  );

  let statusLabel = "Optimal Rhythm";
  let advice =
    "Your schedule meets daily sleep needs. Keep gradual AC setpoint comfort to protect deep and REM sleep.";

  if (nightlyDelta < -0.75) {
    statusLabel = "Short Sleep";
    advice = `Your schedule is short by ${Math.abs(nightlyDelta).toFixed(1)} hrs/night. Repeating this builds ${weeklyDebt.toFixed(1)} hrs of weekly sleep debt — consider moving bedtime earlier.`;
  } else if (nightlyDelta < -0.05) {
    statusLabel = "Slightly Short";
    advice = `Your schedule is ${Math.round(Math.abs(nightlyDelta) * 60)} min short of your ${dailyNeed.toFixed(1)} hr target. Shift bedtime earlier to avoid weekly sleep debt.`;
  }

  return {
    planned_duration_hours: planned,
    daily_need_hours: dailyNeed,
    nightly_delta_hours: nightlyDelta,
    weekly_sleep_debt_hours: weeklyDebt,
    recovery_nights_needed: recoveryNights,
    status_label: statusLabel,
    sleep_score: sleepScore,
    advice,
  };
}

export function buildLocalSleepCurve(
  req: SleepCurveRequest,
  personalBiasC: number = 0,
): SleepCurveResult {
  const initialTemp = Math.max(18, Math.min(25, Math.round(req.initial_temp_c)));
  const mlPeak = adaptiveSetpoint(req.outdoor_temp, "SLEEP", req.humidity, personalBiasC);
  const peakSetpoint = Math.max(initialTemp, Math.min(27, mlPeak));

  const durationMin = computeSleepDurationMinutes(req.bedtime, req.wake_time);
  const durationHours = Math.round((durationMin / 60) * 100) / 100;
  const startMin = parseHhmm(req.bedtime);
  const rawPreCool = Number.isFinite(req.pre_cool_minutes) ? req.pre_cool_minutes : 45;
  const preCoolMinutes = Math.max(0, Math.min(Math.round(rawPreCool), durationMin - 1));
  const onsetFrac = preCoolMinutes / durationMin;
  const deepEnd = Math.min(0.92, Math.max(0.58, onsetFrac + 0.16));
  const remEnd = Math.min(0.97, Math.max(0.88, deepEnd + 0.08));

  const offsetSet = new Set<number>();
  for (let m = 0; m < durationMin; m += 60) offsetSet.add(m);
  offsetSet.add(durationMin);
  if (preCoolMinutes > 0 && preCoolMinutes < durationMin) {
    offsetSet.add(preCoolMinutes);
  }
  const offsets = Array.from(offsetSet).sort((a, b) => a - b);

  const span = peakSetpoint - initialTemp;
  const points: SleepCurvePoint[] = offsets.map((off) => {
    const frac = off / durationMin;
    let phase: SleepPhase;
    let phaseLabel: string;
    let smoothTemp: number;

    if (preCoolMinutes > 0 && frac <= onsetFrac + 1e-6) {
      phase = "onset";
      phaseLabel = "Pre-cool";
      smoothTemp = initialTemp;
    } else if (frac <= deepEnd) {
      phase = "deep";
      phaseLabel = "Tidur Dalam";
      const progress = (frac - onsetFrac) / Math.max(0.02, deepEnd - onsetFrac);
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * progress);
      smoothTemp = initialTemp + span * (0.85 * eased);
    } else if (frac < remEnd) {
      phase = "rem";
      phaseLabel = "Fase REM";
      const progress = (frac - deepEnd) / Math.max(0.02, remEnd - deepEnd);
      smoothTemp = initialTemp + span * (0.85 + 0.15 * progress);
    } else {
      phase = "wake";
      phaseLabel = "Menjelang Bangun";
      smoothTemp = peakSetpoint;
    }

    const targetSp = Math.max(initialTemp, Math.min(27, pythonRound(smoothTemp)));
    const pointSavingPct = Math.min(55, Math.max(0, (smoothTemp - initialTemp) * 6.5));
    const powerPct = Math.round(Math.max(45, 100 - pointSavingPct) * 10) / 10;
    const estimatedWatts = Math.round(req.ac_power_pk * 800 * (powerPct / 100));
    return {
      offset_minutes: off,
      time_label: formatMinutes(startMin + off),
      phase,
      phase_label: phaseLabel,
      target_setpoint: targetSp,
      smooth_temp_c: Math.round(smoothTemp * 10) / 10,
      power_pct: powerPct,
      estimated_watts: estimatedWatts,
    };
  });

  const acKw = req.ac_power_pk * 0.8;
  const baselineKwh = acKw * durationHours;
  const avgSavingPct =
    points.reduce((acc, pt) => acc + Math.max(0, (pt.target_setpoint - initialTemp) * 6.5), 0) /
    Math.max(1, points.length);
  const savedPct = Math.round(Math.min(55, avgSavingPct) * 10) / 10;
  const savedKwh = Math.round(baselineKwh * (savedPct / 100) * 100) / 100;
  const savedIdr = Math.round(savedKwh * req.electricity_rate_per_kwh);

  return {
    bedtime: req.bedtime,
    wake_time: req.wake_time,
    duration_hours: durationHours,
    initial_temp_c: initialTemp,
    pre_cool_minutes: preCoolMinutes,
    peak_setpoint_c: peakSetpoint,
    ml_model_used: "ASHRAE 55 Lokal",
    personal_bias_c: personalBiasC,
    schedule_enabled: req.schedule_enabled,
    points,
    savings_vs_constant_initial_kwh: savedKwh,
    savings_vs_constant_initial_idr: savedIdr,
    savings_vs_constant_initial_pct: savedPct,
    sleep_debt: computeSleepDebt(durationHours, req.target_sleep_hours, durationHours),
    automation_mode: "Simulasi Perangkat Lunak (Siap Integrasi IoT IR Blaster)",
    source: "fallback",
  };
}
