export type SleepDebtSummary = {
  planned_duration_hours: number;
  daily_need_hours: number;
  nightly_delta_hours: number;
  weekly_sleep_debt_hours: number;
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

  const durationPenalty = Math.max(0, dailyNeed - planned) * 18;
  const surplusPenalty = Math.max(0, planned - dailyNeed - 1.5) * 6;
  const sleepScore = Math.max(
    35,
    Math.min(100, Math.round(100 - durationPenalty - surplusPenalty)),
  );

  let statusLabel = "Optimal Rhythm";
  let advice =
    "Your schedule meets daily sleep needs. Keep a comfortable AC setpoint to protect deep and REM sleep.";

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
    status_label: statusLabel,
    sleep_score: sleepScore,
    advice,
  };
}
