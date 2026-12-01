import { findCity, type CityInfo } from "./cities";
import { fetchJson } from "./http";

export type WeatherSnapshot = {
  city: string;
  temp: number;
  humidity: number;
  weatherCode: number;
  isDay: boolean;
  sunrise: string;
  sunset: string;
  observedAt: string;
};

export type WeatherKind = "clear" | "partly" | "cloudy" | "fog" | "rain" | "storm";

export function classifyWeatherCode(code: number): WeatherKind {
  if (code === 0) return "clear";
  if (code === 1 || code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  return "cloudy";
}

export function describeWeatherCode(code: number, isDay: boolean): string {
  const kind = classifyWeatherCode(code);
  switch (kind) {
    case "clear":
      return isDay ? "Cerah" : "Malam Cerah";
    case "partly":
      return isDay ? "Cerah Berawan" : "Berawan Tipis";
    case "cloudy":
      return "Berawan";
    case "fog":
      return "Berkabut";
    case "rain":
      return code >= 63 || code >= 81 ? "Hujan" : "Gerimis";
    case "storm":
      return "Badai Petir";
  }
}

export async function fetchWeatherSnapshot(
  signal: AbortSignal,
  cityInfo: CityInfo = findCity("Yogyakarta"),
): Promise<WeatherSnapshot> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${cityInfo.latitude}&longitude=${cityInfo.longitude}` +
    "&current=temperature_2m,relative_humidity_2m,weather_code,is_day&daily=sunrise,sunset&forecast_days=1&timezone=auto";

  const data = await fetchJson(url, { timeoutMs: 3000, signal });
  const root = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
  const current = root ? root.current : null;
  if (typeof current !== "object" || current === null) throw new Error("Missing current block");

  const {
    temperature_2m: temp,
    relative_humidity_2m: humidity,
    weather_code: rawCode,
    is_day: rawIsDay,
    time,
  } = current as Record<string, unknown>;

  if (typeof temp !== "number" || !Number.isFinite(temp) || temp < -10 || temp > 50) {
    throw new Error("Unexpected temperature_2m");
  }
  if (typeof humidity !== "number" || !Number.isFinite(humidity) || humidity < 0 || humidity > 100) {
    throw new Error("Unexpected relative_humidity_2m");
  }
  if (typeof time !== "string" || time.length < 16) throw new Error("Unexpected time");

  const daily =
    root && typeof root.daily === "object" && root.daily !== null
      ? (root.daily as Record<string, unknown>)
      : null;
  const sunriseArr = daily && Array.isArray(daily.sunrise) ? daily.sunrise : [];
  const sunsetArr = daily && Array.isArray(daily.sunset) ? daily.sunset : [];

  const weatherCode = typeof rawCode === "number" ? rawCode : 0;
  const isDay = typeof rawIsDay === "number" ? rawIsDay === 1 : true;
  const sunrise =
    typeof sunriseArr[0] === "string" && sunriseArr[0].length >= 16
      ? sunriseArr[0].slice(11, 16).replace(":", ".")
      : "05.30";
  const sunset =
    typeof sunsetArr[0] === "string" && sunsetArr[0].length >= 16
      ? sunsetArr[0].slice(11, 16).replace(":", ".")
      : "17.45";

  return {
    city: cityInfo.name,
    temp,
    humidity,
    weatherCode,
    isDay,
    sunrise,
    sunset,
    observedAt: time.slice(11, 16).replace(":", "."),
  };
}
