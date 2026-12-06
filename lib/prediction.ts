import type { PredictionInput, PredictionResult } from "./types";

const icyWeather = /\b(?:freezing rain|freezing drizzle|ice|icy|sleet|wintry mix)\b/i;
const winterWeather = /\b(?:snow(?:fall| showers?)?|freezing rain|freezing drizzle|ice|icy|sleet|wintry mix)\b/i;
const severeOperationsWarning = /^(?:tornado|severe thunderstorm|flash flood|flood|high wind|hurricane|tropical storm|blizzard|snow squall) warning$/i;

export function nextSchoolDate(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  const date = new Date(Date.UTC(value("year"), value("month") - 1, value("day") + 1));

  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  return date.toISOString().slice(0, 10);
}

function includesAny(text: string, terms: string[]) {
  const normalized = text.toLowerCase();
  return terms.some((term) => normalized.includes(term));
}

function parseHighestWindGust(...values: Array<string | null>) {
  return values.reduce((highest, value) => {
    const matches = value?.match(/\d+/g) ?? [];
    const localHighest = Math.max(0, ...matches.map(Number));
    return Math.max(highest, localHighest);
  }, 0);
}

function capScore(score: number) {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function createMorningCommuteRisk(weather: PredictionInput["weather"], targetDate: string) {
  const easternDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
  const commuteHours = weather.hourlyForecast.filter((hour) => {
    const time = new Date(hour.time);
    if (!Number.isFinite(time.getTime()) || easternDate.format(time) !== targetDate) return false;
    const localHour = time.toLocaleString("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/New_York"
    });
    const numericHour = Number(localHour);
    return numericHour >= 5 && numericHour <= 9;
  });

  let score = 8;
  const factors: string[] = [];
  const commuteText = commuteHours.map((hour) => hour.shortForecast).join(" ").toLowerCase();
  const maxPrecip = Math.max(0, ...commuteHours.map((hour) => hour.precipitationChance ?? 0));
  const minTemp = Math.min(...commuteHours.map((hour) => hour.temperatureF));

  const wintryCommute = winterWeather.test(commuteText);
  if (wintryCommute) {
    score += 40;
    factors.push("Wintry precipitation is mentioned during the 5 AM-9 AM commute window.");
  }

  if (wintryCommute && maxPrecip >= 70) {
    score += 20;
    factors.push("Precipitation chances are high during the morning commute.");
  } else if (wintryCommute && maxPrecip >= 40) {
    score += 10;
    factors.push("Precipitation is possible during the morning commute.");
  }

  if (Number.isFinite(minTemp) && minTemp <= 20) {
    score += 12;
    factors.push("Very cold temperatures may affect morning travel comfort and operations.");
  }

  if (factors.length === 0) {
    factors.push("No strong commute-specific weather signal appears in the next hourly forecast.");
  }

  const cappedScore = capScore(score);
  const label = cappedScore >= 65 ? "High" : cappedScore >= 35 ? "Medium" : "Low";

  return {
    available: commuteHours.length > 0,
    label,
    score: cappedScore,
    factors,
    explanation:
      !commuteHours.length ? "Hourly coverage is unavailable for the target morning." : label === "High"
        ? "The 5 AM-9 AM window has weather signals that could affect school travel."
        : label === "Medium"
          ? "The commute window has some weather to monitor, but impacts are not clearly severe."
          : "The commute window looks relatively low-risk based on the available hourly forecast."
  } as const;
}

export function createPrediction({ weather, now = new Date() }: PredictionInput): PredictionResult {
  let score = 12;
  const factors: Array<{ label: string; weight: number }> = [];
  const scoreBreakdown: Array<{ label: string; points: number }> = [
    { label: "Base weather monitoring score", points: 12 }
  ];

  const alertText = weather.alerts.map((alert) => `${alert.event} ${alert.headline}`).join(" ");
  const severeWarning = weather.alerts.find(({ event }) => severeOperationsWarning.test(event.trim()));
  const forecastText = [
    weather.shortForecast,
    weather.detailedForecast,
    weather.overnightForecast,
    weather.morningForecast
  ]
    .filter(Boolean)
    .join(" ");

  if (includesAny(alertText, ["winter storm warning", "ice storm warning"])) {
    score += 45;
    factors.push({ label: "A winter storm or ice storm warning is active.", weight: 45 });
    scoreBreakdown.push({ label: "Winter storm or ice storm warning", points: 45 });
  } else if (includesAny(alertText, ["winter weather advisory", "winter storm watch"])) {
    score += 24;
    factors.push({ label: "A winter weather advisory or watch is active.", weight: 24 });
    scoreBreakdown.push({ label: "Winter weather advisory or watch", points: 24 });
  }

  if (severeWarning) {
    score += 36;
    factors.push({ label: `${severeWarning.event} is active for the forecast location.`, weight: 36 });
    scoreBreakdown.push({ label: severeWarning.event, points: 36 });
  }

  if (icyWeather.test(forecastText)) {
    score += 34;
    factors.push({ label: "Forecast wording mentions freezing rain, ice, sleet, or a wintry mix.", weight: 34 });
    scoreBreakdown.push({ label: "Freezing rain, ice, sleet, or wintry mix", points: 34 });
  }

  const snowfall = weather.expectedSnowfallInches ?? 0;
  if (snowfall >= 4) {
    score += 38;
    factors.push({ label: `${snowfall} inches of snow are expected before the morning window.`, weight: 38 });
    scoreBreakdown.push({ label: "4+ inches of expected snow", points: 38 });
  } else if (snowfall >= 2) {
    score += 24;
    factors.push({ label: `${snowfall} inches of snow are expected before the morning window.`, weight: 24 });
    scoreBreakdown.push({ label: "2+ inches of expected snow", points: 24 });
  } else if (snowfall > 0) {
    score += 8;
    factors.push({ label: "Light snow is possible before the morning window.", weight: 8 });
    scoreBreakdown.push({ label: "Light snow possible", points: 8 });
  }

  const gust = parseHighestWindGust(weather.windGust, weather.windSpeed);
  if (gust >= 35 && (snowfall > 0 || winterWeather.test(forecastText))) {
    score += 18;
    factors.push({ label: "Strong wind gusts could worsen snow or ice impacts.", weight: 18 });
    scoreBreakdown.push({ label: "Strong gusts with wintry conditions", points: 18 });
  } else if (gust >= 40) {
    score += 10;
    factors.push({ label: "Strong wind gusts may affect travel or outdoor operations.", weight: 10 });
    scoreBreakdown.push({ label: "Strong wind gusts", points: 10 });
  }

  if (weather.currentTemperatureF !== null && weather.currentTemperatureF <= 12) {
    score += 14;
    factors.push({ label: "Very cold temperatures can increase delay risk.", weight: 14 });
    scoreBreakdown.push({ label: "Very cold temperatures", points: 14 });
  }

  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", hour: "numeric", hourCycle: "h23"
  }).format(now));

  const precipitationChance = weather.precipitationChance ?? 0;
  const hasDisruptionSignal = snowfall > 0 || winterWeather.test(forecastText) || Boolean(severeWarning) ||
    includesAny(alertText, ["winter storm warning", "ice storm warning", "winter weather advisory", "winter storm watch"]);
  if (hasDisruptionSignal && precipitationChance >= 70) {
    score += 8;
    factors.push({ label: "Precipitation chances are high in the near-term forecast.", weight: 8 });
    scoreBreakdown.push({ label: "High near-term precipitation chance", points: 8 });
  }

  const cappedScore = capScore(score);
  const riskLevel = cappedScore >= 68 ? "High" : cappedScore >= 38 ? "Medium" : "Low";

  let label: PredictionResult["label"] = "Normal Operations Likely";
  if (cappedScore >= 72) {
    label = "Closure Possible";
  } else if (cappedScore >= 52) {
    label = "Delay Possible";
  } else if (cappedScore >= 38) {
    label = hour >= 10 && includesAny(forecastText, ["afternoon", "evening", "thunderstorm", "wind"]) 
      ? "Early Dismissal Possible"
      : "Monitor Conditions";
  }

  const topFactors = factors
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
    .map((factor) => factor.label);

  if (topFactors.length === 0) {
    topFactors.push("No major winter weather signal is present in the current NWS data.");
  }

  return {
    label,
    confidence: cappedScore,
    riskLevel,
    topFactors,
    scoreBreakdown,
    morningCommuteRisk: createMorningCommuteRisk(weather, nextSchoolDate(now)),
    explanation:
      cappedScore >= 68
        ? "Current weather signals suggest meaningful disruption risk, especially if timing overlaps the morning commute."
        : cappedScore >= 38
          ? "Some weather factors deserve attention, but the available data does not clearly point to a closure-level event."
          : "Current weather factors point toward routine operations",
    generatedAt: new Date().toISOString()
  };
}
