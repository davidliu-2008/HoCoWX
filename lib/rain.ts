export type RainTier = "none" | "light" | "moderate" | "heavy" | "very-heavy";

export type RainInfo = {
  tier: RainTier;
  /** Plain label such as "Heavy rain". Empty when no rain is expected. */
  label: string;
  /** Expected total in inches (low, high), when the forecast text gives one. */
  inchesLow: number | null;
  inchesHigh: number | null;
  /** 0 to 4 filled drops for a quick visual read. */
  drops: 0 | 1 | 2 | 3 | 4;
};

const wordValues: Record<string, number> = {
  "a tenth": 0.1,
  tenth: 0.1,
  quarter: 0.25,
  "a quarter": 0.25,
  half: 0.5,
  "a half": 0.5,
  "three quarters": 0.75,
  "three-quarters": 0.75,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6
};

const quantity = "(three[- ]quarters|an? tenth|an? quarter|an? half|tenth|quarter|half|one|two|three|four|five|six|\\d+(?:\\.\\d+)?)";

function toNumber(token: string) {
  const cleaned = token.toLowerCase().replace(/\s+/g, " ");
  return wordValues[cleaned] ?? Number.parseFloat(cleaned);
}

/** Reads amounts like "between 1 and 2 inches" or "less than a tenth of an inch". */
export function rainfallInches(text: string): { low: number; high: number } | null {
  const lower = text.toLowerCase();
  const sentences = lower.split(/(?<=\.)\s+/).filter((sentence) => /inch/.test(sentence) && /(rain|precip|shower|storm)/.test(sentence) && !/snow|ice accumulation|sleet/.test(sentence));

  for (const sentence of sentences) {
    const less = sentence.match(new RegExp(`less than ${quantity}\\s+(?:of an )?inch`));
    if (less) {
      return { low: 0, high: toNumber(less[1]) };
    }

    const range = sentence.match(new RegExp(`(?:between )?${quantity}\\s+(?:and|to)\\s+${quantity}\\s+(?:of an )?inch`));
    if (range) {
      const [a, b] = [toNumber(range[1]), toNumber(range[2])];
      return { low: Math.min(a, b), high: Math.max(a, b) };
    }

    const single = sentence.match(new RegExp(`(?:around|near|about|of)\\s+${quantity}\\s+(?:of an )?inch`));
    if (single) {
      const value = toNumber(single[1]);
      return { low: value, high: value };
    }
  }

  return null;
}

// Tiers use the middle of the forecast range, so "1 to 2 inches" reads as heavy rain
// and "2 to 3 inches" as very heavy.
function tierFromInches(low: number, high: number): RainTier {
  const middle = (low + high) / 2;
  if (middle >= 2) return "very-heavy";
  if (middle >= 1) return "heavy";
  if (middle >= 0.25) return "moderate";
  return "light";
}

const labels: Record<RainTier, string> = {
  none: "",
  light: "Light rain",
  moderate: "Steady rain",
  heavy: "Heavy rain",
  "very-heavy": "Very heavy rain"
};

const dropCounts: Record<RainTier, RainInfo["drops"]> = { none: 0, light: 1, moderate: 2, heavy: 3, "very-heavy": 4 };

function fraction(value: number) {
  const whole = Math.floor(value + 1e-9);
  const rest = value - whole;
  const glyph = rest >= 0.875 ? null : rest >= 0.625 ? "¾" : rest >= 0.375 ? "½" : rest >= 0.125 ? "¼" : "";
  if (glyph === null) return String(whole + 1);
  if (value < 0.2 && value > 0) return String(Math.round(value * 10) / 10);
  return `${whole > 0 ? whole : ""}${glyph}` || "0";
}

/** Rounds to the nearest quarter inch and writes it the way forecasters do. */
export function formatInches(low: number | null, high: number | null) {
  if (high === null || high <= 0) return null;
  if (low === null || low === high) return `about ${fraction(high)} in`;
  if (low === 0) return `under ${fraction(high)} in`;
  const [a, b] = [fraction(low), fraction(high)];
  return a === b ? `about ${a} in` : `${a}–${b} in`;
}

export function rainInfo(
  periods: Array<{ shortForecast: string; detailedForecast: string; chance: number | null }>
): RainInfo {
  let low = 0;
  let high = 0;
  let sawAmount = false;
  let heavyWords = false;
  let wet = false;

  for (const period of periods) {
    const text = `${period.shortForecast}. ${period.detailedForecast}`;
    const lower = text.toLowerCase();
    const mentionsRain = /\b(rain|showers?|thunderstorms?|downpours?|drizzle)\b/.test(lower.replace(/freezing rain/g, ""));
    const chance = period.chance ?? (mentionsRain ? 50 : 0);

    if (!mentionsRain || chance < 30) {
      continue;
    }

    wet = true;
    const amount = rainfallInches(text);
    if (amount) {
      sawAmount = true;
      low += amount.low;
      high += amount.high;
    }
    if (/heavy rain|heavy downpour|torrential|heavy showers|excessive rain/.test(lower)) {
      heavyWords = true;
    }
  }

  if (!wet) {
    return { tier: "none", label: "", inchesLow: null, inchesHigh: null, drops: 0 };
  }

  let tier: RainTier = sawAmount ? tierFromInches(low, high) : "light";

  if (!sawAmount) {
    const peak = Math.max(...periods.map((period) => period.chance ?? 0));
    tier = peak >= 70 ? "moderate" : "light";
  }

  if (heavyWords && (tier === "light" || tier === "moderate")) {
    tier = "heavy";
  }

  return {
    tier,
    label: labels[tier],
    inchesLow: sawAmount ? Math.round(low * 100) / 100 : null,
    inchesHigh: sawAmount ? Math.round(high * 100) / 100 : null,
    drops: dropCounts[tier]
  };
}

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
