import type { WeatherAlert, WeatherSummary } from "./types";
import { rainInfo } from "./rain";
import { getVisualCrossingHistory } from "./visual-crossing";

const CACHE_TTL_MS = 10 * 60 * 1000;

const weatherCache = new Map<string, { value: WeatherSummary; expiresAt: number }>();

type NwsPeriod = {
  name: string;
  startTime: string;
  endTime: string;
  isDaytime: boolean;
  temperature: number;
  windSpeed: string;
  windGust?: string | null;
  shortForecast: string;
  detailedForecast: string;
  probabilityOfPrecipitation?: { value: number | null };
};

type GridValue = {
  validTime: string;
  value: number | null;
};

type ObservationFeature = {
  properties: {
    timestamp?: string;
    temperature?: { value: number | null };
  };
};

async function fetchNwsJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/geo+json, application/json",
      "User-Agent":
        process.env.NWS_USER_AGENT ??
        "HCPSS school operations weather app (local development; contact@example.com)"
    },
    next: { revalidate: 600 }
  });

  if (!response.ok) {
    throw new Error(`National Weather Service request failed with ${response.status}.`);
  }

  return response.json() as Promise<T>;
}

function chooseMorningPeriod(periods: NwsPeriod[]) {
  return (
    periods.find((period) => /morning/i.test(period.name)) ??
    periods.find((period) => period.isDaytime) ??
    null
  );
}

function formatHourlyPeriod(period: NwsPeriod) {
  return {
    time: period.startTime,
    temperatureF: period.temperature,
    precipitationChance: period.probabilityOfPrecipitation?.value ?? null,
    windSpeed: period.windSpeed,
    windGust: period.windGust ?? null,
    shortForecast: period.shortForecast
  };
}

export function schoolImpactForPeriod(period: Pick<NwsPeriod, "shortForecast" | "detailedForecast">) {
  const text = `${period.shortForecast} ${period.detailedForecast}`.toLowerCase();

  if (/ice storm|freezing rain|blizzard|heavy snow|tornado|hurricane|flash flood/.test(text)) {
    return { level: "High" as const, reason: "Significant hazardous weather could affect school travel." };
  }

  if (/snow|sleet|freezing drizzle|wintry mix|severe thunderstorm|damaging wind|strong wind/.test(text)) {
    return { level: "Medium" as const, reason: "Weather could affect school travel or operations." };
  }

  if (/\b(?:rain|showers?|thunderstorms?)\b/.test(text)) {
    return { level: "Low" as const, reason: "Outdoor activities may be affected." };
  }

  return { level: "Low" as const, reason: "No major school-day weather disruptions are indicated." };
}

function buildOutlookPoints(periods: NwsPeriod[]) {
  return periods.flatMap((period, index) => {
    if (!period.isDaytime) {
      return [];
    }

    const impact = schoolImpactForPeriod(period);
    const night = periods[index + 1] && !periods[index + 1].isDaytime ? periods[index + 1] : null;
    // A day's rain total covers the daytime period plus the night that follows it.
    const rain = rainInfo(
      [period, ...(night ? [night] : [])].map((item) => ({
        shortForecast: item.shortForecast,
        detailedForecast: item.detailedForecast,
        chance: item.probabilityOfPrecipitation?.value ?? null
      }))
    );

    return [
      {
        date: period.startTime,
        dayName: new Intl.DateTimeFormat("en-US", {
          weekday: "long",
          timeZone: "America/New_York"
        }).format(new Date(period.startTime)),
        temperatureF: period.temperature,
        precipitationChance: period.probabilityOfPrecipitation?.value ?? null,
        shortForecast: period.shortForecast,
        impactLevel: impact.level,
        impactReason: impact.reason,
        rain
      }
    ];
  });
}

function buildSchoolDayOutlook(periods: NwsPeriod[]) {
  return buildOutlookPoints(periods)
    .filter((point) => {
      const day = new Date(point.date).getDay();
      return day !== 0 && day !== 6;
    })
    .slice(0, 5);
}

function buildDailyOutlook(periods: NwsPeriod[]) {
  return buildOutlookPoints(periods).slice(0, 7);
}

function inchesFromMillimeters(value: number | null) {
  if (value === null) {
    return null;
  }

  return Math.round((value / 25.4) * 10) / 10;
}

function celsiusToFahrenheit(value: number) {
  return Math.round((value * 9) / 5 + 32);
}

async function fetchYesterdayTemperature(observationStationsUrl: string) {
  try {
    const stations = await fetchNwsJson<{ features: Array<{ id: string }> }>(observationStationsUrl);
    const stationUrl = stations.features[0]?.id;

    if (!stationUrl) {
      return null;
    }

    const target = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const start = new Date(target.getTime() - 90 * 60 * 1000).toISOString();
    const end = new Date(target.getTime() + 90 * 60 * 1000).toISOString();
    const observations = await fetchNwsJson<{ features: ObservationFeature[] }>(
      `${stationUrl}/observations?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`
    );

    const closest = observations.features
      .filter((feature) => feature.properties.timestamp && feature.properties.temperature?.value !== null)
      .sort((a, b) => {
        const aDistance = Math.abs(new Date(a.properties.timestamp as string).getTime() - target.getTime());
        const bDistance = Math.abs(new Date(b.properties.timestamp as string).getTime() - target.getTime());
        return aDistance - bDistance;
      })[0];
    const celsius = closest?.properties.temperature?.value;

    return typeof celsius === "number" ? celsiusToFahrenheit(celsius) : null;
  } catch {
    return null;
  }
}

function sumSnowfallBeforeTomorrowMorning(values: GridValue[] | undefined) {
  if (!values?.length) {
    return null;
  }

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);

  const totalMillimeters = values.reduce((sum, item) => {
    const start = new Date(item.validTime.split("/")[0]);
    if (start <= tomorrow && item.value !== null) {
      return sum + item.value;
    }

    return sum;
  }, 0);

  return inchesFromMillimeters(totalMillimeters);
}

function formatAlert(feature: {
  properties: {
    event?: string;
    status?: string;
    severity?: string;
    headline?: string;
    description?: string;
  };
}): WeatherAlert {
  return {
    event: feature.properties.event ?? "Weather alert",
    severity: feature.properties.severity ?? "Unknown",
    headline: feature.properties.headline ?? "",
    description: feature.properties.description ?? ""
  };
}

export async function getWeatherSummary({
  latitude = 39.2673,
  longitude = -76.7983,
  location = "Howard County",
  forecastHours = 12
}: {
  latitude?: number;
  longitude?: number;
  location?: string;
  forecastHours?: number;
} = {}): Promise<WeatherSummary> {
  const now = Date.now();
  const cacheKey = `${latitude},${longitude},${forecastHours}`;
  const cachedWeather = weatherCache.get(cacheKey);

  if (cachedWeather && cachedWeather.expiresAt > now) {
    return cachedWeather.value;
  }

  const point = await fetchNwsJson<{
    properties: {
      forecast: string;
      forecastHourly: string;
      forecastGridData: string;
      forecastDiscussion?: string;
      observationStations: string;
    };
  }>(`https://api.weather.gov/points/${latitude},${longitude}`);

  const [forecast, hourly, grid, alerts, nwsYesterdayTemperatureF, visualCrossingHistory] = await Promise.all([
    fetchNwsJson<{ properties: { periods: NwsPeriod[] } }>(point.properties.forecast),
    fetchNwsJson<{ properties: { periods: NwsPeriod[] } }>(point.properties.forecastHourly),
    fetchNwsJson<{ properties: { snowfall?: { values: GridValue[] } } }>(point.properties.forecastGridData),
    fetchNwsJson<{ features: Array<Parameters<typeof formatAlert>[0]> }>(
      `https://api.weather.gov/alerts/active?point=${latitude},${longitude}`
    ),
    fetchYesterdayTemperature(point.properties.observationStations),
    getVisualCrossingHistory({ latitude, longitude }).catch(() => null)
  ]);

  const current = hourly.properties.periods[0] ?? null;
  const nextPeriods = forecast.properties.periods.slice(0, 4);
  const overnight = nextPeriods.find((period) => /tonight|overnight/i.test(period.name)) ?? null;
  const morning = chooseMorningPeriod(nextPeriods);
  const period = overnight ?? morning ?? nextPeriods[0];
  const yesterdayTemperatureF =
    visualCrossingHistory?.yesterday ? Math.round(visualCrossingHistory.yesterday.temperatureF) : nwsYesterdayTemperatureF;

  const value: WeatherSummary = {
    location,
    currentTemperatureF: current?.temperature ?? null,
    yesterdayTemperatureF,
    visualCrossingObservation: visualCrossingHistory?.yesterday,
    visualCrossingOvernight: visualCrossingHistory?.overnight,
    visualCrossingAirQuality: visualCrossingHistory?.airQuality,
    yesterdayTemperatureSource: visualCrossingHistory?.yesterday
      ? "Visual Crossing"
      : nwsYesterdayTemperatureF === null
        ? undefined
        : "National Weather Service",
    precipitationChance: current?.probabilityOfPrecipitation?.value ?? null,
    expectedSnowfallInches: sumSnowfallBeforeTomorrowMorning(grid.properties.snowfall?.values),
    windSpeed: current?.windSpeed ?? null,
    windGust: current?.windGust ?? null,
    alerts: alerts.features
      .filter(({ properties }) =>
        (!properties.status || properties.status.trim().toLowerCase() === "actual") &&
        properties.event?.trim().toLowerCase() !== "test message" &&
        !/^monitoring message only\b/i.test(properties.description?.trim() ?? "")
      )
      .map(formatAlert),
    overnightForecast: overnight?.detailedForecast ?? overnight?.shortForecast ?? null,
    forecastPeriod: period && {
      name: period.name,
      shortForecast: period.shortForecast,
      precipitationChance: period.probabilityOfPrecipitation?.value ?? null,
      temperatureF: period.temperature,
      isDaytime: period.isDaytime
    },
    morningForecast: morning?.detailedForecast ?? morning?.shortForecast ?? null,
    shortForecast: current?.shortForecast ?? nextPeriods[0]?.shortForecast ?? null,
    detailedForecast: nextPeriods[0]?.detailedForecast ?? null,
    forecastDiscussion: point.properties.forecastDiscussion ?? null,
    hourlyForecast: hourly.properties.periods.slice(0, forecastHours).map(formatHourlyPeriod),
    schoolDayOutlook: buildSchoolDayOutlook(forecast.properties.periods),
    dailyOutlook: buildDailyOutlook(forecast.properties.periods),
    fetchedAt: new Date().toISOString()
  };

  weatherCache.set(cacheKey, {
    value,
    expiresAt: now + CACHE_TTL_MS
  });

  return value;
}
