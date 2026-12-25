"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDown, CloudRain, ExternalLink, LoaderCircle, MapPin, School, Wind } from "lucide-react";
import { RouteWeather } from "@/components/RouteWeather";
import { WeatherDetail } from "@/components/WeatherDetail";
import { simpleForecast, wetWeather, windWords } from "@/lib/forecast-language";

type DistrictOption = { slug: string; county: string; latitude: number; longitude: number };
type CommuteWindow = "morning" | "afternoon";
type CommuteData = {
  county: string;
  district: string;
  status: string;
  statusKind: string;
  statusUrl: string;
  window: CommuteWindow;
  forecastDate: string | null;
  temperatureLowF: number | null;
  temperatureHighF: number | null;
  precipitationChance: number | null;
  windSpeed: string;
  forecasts: string[];
  alerts: string[];
  hours: { startTime: string; temperatureF: number; forecast: string }[];
  riskLevel: "Low" | "Medium" | "High" | null;
  explanation: string;
  checkedAt: string;
};

const STORAGE_KEY = "hocowx-commute-preferences";
const COUNTY_STORAGE_KEY = "hocowx-county";

const commuteTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", timeZone: "America/New_York" });

export function CommutePlanner({ districts, initialCounty, routeWeatherEnabled }: { districts: DistrictOption[]; initialCounty?: string; routeWeatherEnabled: boolean }) {
  const router = useRouter();
  const [county, setCounty] = useState(initialCounty ?? "howard");
  const selectedDistrict = districts.find(({ slug }) => slug === county);
  const [window, setWindow] = useState<CommuteWindow>("morning");
  const [data, setData] = useState<CommuteData | null>(null);
  const wet = wetWeather(data?.precipitationChance ?? null, data?.forecasts.join(" ") ?? null);
  const wind = windWords(data?.windSpeed ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as { county?: string; window?: CommuteWindow } | null;
      const globalCounty = localStorage.getItem(COUNTY_STORAGE_KEY);
      if (initialCounty) setCounty(initialCounty);
      else if (globalCounty && districts.some((district) => district.slug === globalCounty)) setCounty(globalCounty);
      else if (saved?.county && districts.some((district) => district.slug === saved.county)) setCounty(saved.county);
      if (saved?.window === "morning" || saved?.window === "afternoon") setWindow(saved.window);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setReady(true);
  }, [districts, initialCounty]);

  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ county, window }));
      const response = await fetch(`/api/county-commute?county=${encodeURIComponent(county)}&window=${window}`, { signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail ?? result.error ?? "Commute data could not be loaded.");
      if (!signal.aborted) setData(result);
    } catch (caught) {
      if (!signal.aborted) setError(caught instanceof Error ? caught.message : "Commute data could not be loaded.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [county, window]);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, ready, retryCount]);

  function changeCounty(nextCounty: string) {
    setCounty(nextCounty);
    localStorage.setItem(COUNTY_STORAGE_KEY, nextCounty);
    router.replace(`/commute?county=${encodeURIComponent(nextCounty)}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <label className="min-w-0 flex-1 max-w-sm">
          <span className="sr-only">Maryland county</span>
          <select value={county} onChange={(event) => changeCounty(event.target.value)} className="min-h-11 w-full truncate rounded-md border border-blue-200 bg-white px-2 text-base font-semibold text-ink focus:border-bay focus:ring-2 focus:ring-blue-100">
            {districts.map((district) => <option key={district.slug} value={district.slug}>{district.county}</option>)}
          </select>
        </label>
        {routeWeatherEnabled && <a href="#county-outlook-heading" aria-label="County outlook" className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-bay">
          <span className="hidden sm:inline">County outlook</span><span className="sm:hidden">Outlook</span><ArrowDown size={16} />
        </a>}
      </div>

      {ready && routeWeatherEnabled && selectedDistrict && <RouteWeather key={county} district={selectedDistrict} districts={districts} />}

      <section aria-labelledby="county-outlook-heading" className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="county-outlook-heading" className="scroll-mt-24 text-2xl font-bold text-ink">County commute outlook</h2>
        <fieldset className="w-full sm:w-80">
          <legend className="mb-2 text-sm font-bold text-ink">Commute window</legend>
          <div className="grid grid-cols-2 rounded-md bg-blue-50 p-1">
            {(["morning", "afternoon"] as const).map((option) => (
              <button key={option} type="button" aria-pressed={window === option} onClick={() => setWindow(option)} className={`min-h-11 rounded px-3 text-sm font-bold capitalize transition ${window === option ? "bg-white text-bay shadow-sm" : "text-slate-500 hover:text-bay"}`}>
                {option === "morning" ? "5–9 AM" : "2–5 PM"}
              </button>
            ))}
          </div>
        </fieldset>
      </section>

      {loading ? (
        <div role="status" className="flex min-h-72 items-center justify-center rounded-lg bg-white"><LoaderCircle aria-hidden="true" className="h-7 w-7 animate-spin text-bay" /><span className="ml-3 font-semibold text-slate-600">Loading your commute outlook…</span></div>
      ) : error ? (
        <div role="alert" className="rounded-lg bg-red-50 p-5 text-red-800"><p className="font-bold">Commute outlook unavailable</p><p className="mt-2 text-sm">{error}</p><button type="button" onClick={() => setRetryCount(count => count + 1)} className="mt-4 min-h-11 font-bold underline">Try again</button></div>
      ) : data ? (
        <section className="overflow-hidden rounded-lg bg-navy text-white shadow-panel" aria-live="polite">
          <div className="grid lg:grid-cols-[0.72fr_1.28fr]">
            <div className="p-6 sm:p-8">
              <p className="text-sm font-bold uppercase tracking-wide text-blue-200">{data.county}</p>
              <h2 className="mt-3 text-3xl font-bold">{data.riskLevel === "High" ? "Hazardous travel possible" : data.riskLevel === "Medium" ? "Weather may slow travel" : data.riskLevel === "Low" ? "No major travel impacts expected" : "Commute outlook unavailable"}</h2>
              {data.explanation && <p className="mt-4 leading-7 text-blue-100">{data.explanation}</p>}
              <p className="mt-5 text-sm font-semibold text-blue-200">{data.forecastDate ? new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York" }).format(new Date(data.forecastDate)) : "Next available school commute"}</p>
            </div>
            <div className="grid grid-cols-2 gap-px bg-white/10 max-sm:[&>div]:p-4 max-sm:[&>div>div]:text-lg max-sm:[&>div>p:not(:first-child)]:text-lg">
              <div className="bg-white/5 p-6">
                <p className="flex items-center gap-2 text-sm font-bold text-blue-200"><MapPin className="h-4 w-4" />Temperature</p>
                <p className="mt-3 text-3xl font-black">
                  {data.temperatureLowF === null ? "Unavailable" : data.temperatureLowF === data.temperatureHighF
                    ? `${data.temperatureLowF}°` : `${data.temperatureLowF}°–${data.temperatureHighF}°`}
                </p>
              </div>
              <div className="bg-white/5 p-6">
                <p className="flex items-center gap-2 text-sm font-bold text-blue-200"><CloudRain className="h-4 w-4" />{wet.label}</p>
                <div className="mt-3 text-2xl font-black">
                  <WeatherDetail detail={wet.detail && `Highest hourly chance: ${data.precipitationChance}%`}>{wet.likelihood}</WeatherDetail>
                </div>
              </div>
              <div className="bg-white/5 p-6">
                <p className="flex items-center gap-2 text-sm font-bold text-blue-200"><Wind className="h-4 w-4" />Wind</p>
                <div className="mt-3 text-2xl font-black"><WeatherDetail detail={wind.detail}>{wind.label}</WeatherDetail></div>
              </div>
              <div className="bg-white/5 p-6"><p className="flex items-center gap-2 text-sm font-bold text-blue-200"><School className="h-4 w-4" />Current district status</p><p className="mt-3 text-2xl font-black">{data.status}</p><a href={data.statusUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-blue-200 hover:text-white">Official source <ExternalLink className="h-3.5 w-3.5" /></a></div>
            </div>
          </div>
          <div className="grid gap-4 border-t border-white/10 p-6 sm:grid-cols-2 sm:p-8">
            {data.hours.length > 0 && <div className="sm:col-span-2">
              <h3 className="text-sm font-bold text-blue-200">Hour by hour (ET)</h3>
              <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {data.hours.map((hour) => <li key={hour.startTime} className="min-w-0 rounded-md bg-white/10 p-3">
                  <time dateTime={hour.startTime} className="text-sm font-bold">{commuteTime.format(new Date(hour.startTime))}</time>
                  <p className="mt-1 text-sm text-blue-100">{simpleForecast(hour.forecast)} · {hour.temperatureF}°F</p>
                </li>)}
              </ul>
              <p className="mt-3 text-xs text-blue-100">National Weather Service forecast for a point in {data.county}. Conditions can vary along your route.</p>
            </div>}
            {data.alerts.length > 0 && <div className="sm:col-span-2"><h3 className="text-sm font-bold text-blue-200">Alerts during this commute</h3><ul className="mt-2 space-y-2">{data.alerts.map((alert) => <li key={alert} className="flex gap-2 text-sm"><AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />{alert}</li>)}</ul></div>}
          </div>
        </section>
      ) : null}
    </div>
  );
}
