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
