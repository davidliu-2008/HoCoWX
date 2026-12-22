import type { RainInfo } from "./rain";
export type HcpssStatus = {
  heading: string;
  updateDate: string | null;
  operationStatus: string;
  message: string;
  sourceUrl: string;
  fetchedAt: string;
};

export type WeatherAlert = {
  event: string;
  severity: string;
  headline: string;
  description: string;
};

export type WeatherSummary = {
  location: string;
  currentTemperatureF: number | null;
  yesterdayTemperatureF?: number | null;
  yesterdayTemperatureSource?: "Visual Crossing" | "National Weather Service";
  visualCrossingObservation?: {
    observedAt: string;
    temperatureF: number;
    precipitationInches: number | null;
    windSpeedMph: number | null;
  };
  visualCrossingOvernight?: {
    date: string;
    hoursObserved: number;
    lowTemperatureF: number;
    precipitationInches: number | null;
    peakWindSpeedMph: number | null;
  };
  visualCrossingAirQuality?: { index: number; validAt: string };
  precipitationChance: number | null;
  expectedSnowfallInches: number | null;
  windSpeed: string | null;
  windGust: string | null;
  alerts: WeatherAlert[];
  overnightForecast: string | null;
  forecastPeriod?: {
    name: string;
    shortForecast: string;
    precipitationChance: number | null;
    temperatureF: number;
    isDaytime: boolean;
  };
  morningForecast: string | null;
  shortForecast: string | null;
  detailedForecast: string | null;
  forecastDiscussion: string | null;
  hourlyForecast: HourlyForecastPoint[];
  schoolDayOutlook?: SchoolDayOutlookPoint[];
  dailyOutlook?: SchoolDayOutlookPoint[];
  fetchedAt: string;
};

export type SchoolDayOutlookPoint = {
  date: string;
  rain?: RainInfo;
  dayName: string;
  temperatureF: number;
  precipitationChance: number | null;
  shortForecast: string;
  impactLevel: "Low" | "Medium" | "High";
  impactReason: string;
};

export type HourlyForecastPoint = {
  time: string;
  temperatureF: number;
  precipitationChance: number | null;
  windSpeed: string;
  windGust: string | null;
  shortForecast: string;
};

export type PredictionInput = {
  weather: WeatherSummary;
  now?: Date;
};

export type PredictionFactor = {
  label: string;
  points: number;
};

export type PredictionResult = {
  label:
    | "Normal Operations Likely"
    | "Delay Possible"
    | "Closure Possible"
    | "Early Dismissal Possible"
    | "Monitor Conditions";
  confidence: number;
  riskLevel: "Low" | "Medium" | "High";
  topFactors: string[];
  scoreBreakdown: PredictionFactor[];
  morningCommuteRisk: {
    available?: boolean;
    label: "Low" | "Medium" | "High";
    score: number;
    factors: string[];
    explanation: string;
  };
  explanation: string;
  generatedAt: string;
};
