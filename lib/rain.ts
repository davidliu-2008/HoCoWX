export type RainTier = "none" | "light" | "moderate" | "heavy" | "very-heavy";

/** Rain intensity for one hourly period, read from NWS wording and chance of rain. */
export function hourRainTier(shortForecast: string, chance: number | null): RainTier {
  const text = shortForecast.toLowerCase();
  if (/freezing|snow|sleet|wintry/.test(text)) return "none";
  const wet = /rain|shower|drizzle|thunder|storm/.test(text);
  if (!wet || (chance !== null && chance < 30)) return "none";
  if (/heavy|thunder|storm/.test(text)) return /heavy/.test(text) && (chance ?? 100) >= 70 ? "very-heavy" : "heavy";
  if (/light|drizzle|slight/.test(text)) return "light";
  if (/showers/.test(text) && (chance ?? 100) < 60) return "light";
  return "moderate";
}
