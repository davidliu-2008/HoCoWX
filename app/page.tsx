import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  AlertTriangle,
  CalendarDays,
  CloudSun,
  Droplets,
  Flower2,
  Gauge,
  School,
  Snowflake,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Wind
} from "lucide-react";
import { DashboardAnnouncement } from "@/components/DashboardAnnouncement";
import { ANNOUNCEMENTS_ENABLED } from "@/lib/site-features";
import { WeatherAlertPopup } from "@/components/WeatherAlertPopup";
import { PageTabs } from "@/components/PageTabs";
import { CountyPreference } from "@/components/CountyPreference";
import { LiveRadar } from "@/components/LiveRadar";
import { PartnershipSelector } from "@/components/PartnershipSelector";
import { getHcpssStatus } from "@/lib/hcpss-status";
import { getMarylandDistrictStatus } from "@/lib/maryland-operations";
import { formatInches, type RainInfo, type RainTier } from "@/lib/rain";
import {
  activeBreak,
  addDays,
  calendarEventOn,
  calendarNote,
  easternDateKey,
  formatDayKey,
  isSchoolDay,
  isSchoolOff,
  occasionName,
  type BreakWindow,
  type CalendarEvent
} from "@/lib/school-calendar";
import { getMarylandDistrict, marylandDistricts } from "@/lib/maryland-districts";
import { createStoredImpactPrediction } from "@/lib/impact-service";
import { getWeatherSummary } from "@/lib/weather";
import { forecastTakeaway, simpleForecast, wetWeather, windWords } from "@/lib/forecast-language";
import { WeatherDetail } from "@/components/WeatherDetail";
import type { HcpssStatus, PredictionResult, SchoolDayOutlookPoint, WeatherSummary } from "@/lib/types";

const homepageTitle = "Maryland Weather & School Closings";
const homepageDescription = "Get Maryland weather forecasts, Maryland school closing updates, snow day predictions, and local weather alerts.";
const homepageUrl = "https://hocoweatherchannel.org/";

export const metadata: Metadata = {
  title: { absolute: homepageTitle },
  description: homepageDescription,
  alternates: { canonical: homepageUrl },
  robots: { index: true, follow: true },
  openGraph: {
    title: homepageTitle,
    description: homepageDescription,
    url: homepageUrl,
    siteName: "Maryland Weather & School Closings",
    type: "website",
    locale: "en_US",
    images: [{
      url: "https://hocoweatherchannel.org/hoco-weather-channel-logo.png",
      width: 500,
      height: 500,
      alt: "Maryland weather and school closings logo"
    }]
  },
  twitter: {
    card: "summary",
    title: homepageTitle,
    description: homepageDescription,
    images: ["https://hocoweatherchannel.org/hoco-weather-channel-logo.png"]
  }
};

export const dynamic = "force-dynamic";

type LoadState<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

async function safeLoad<T>(loader: () => Promise<T>): Promise<LoadState<T>> {
  try {
    return { ok: true, data: await loader() };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Something went wrong."
    };
  }
}

function formatTime(value: string | null | undefined) {
  if (!value) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York"
  }).format(new Date(value));
}

function Stat({
  icon,
  label,
  value
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-500">
        {icon}
        {label}
      </div>
      <div className="text-lg font-semibold text-ink">{value}</div>
    </div>
  );
}

function TemperatureComparison({ weather }: { weather: WeatherSummary }) {
  const current = weather.currentTemperatureF;
  const yesterday = weather.yesterdayTemperatureF;

  if (current === null || yesterday === null || yesterday === undefined) {
    return <span>Yesterday comparison unavailable</span>;
  }

  const difference = current - yesterday;

  if (difference === 0) {
    return <span>Same temperature as this time yesterday</span>;
  }

  const warmer = difference > 0;

  return (
    <span className="inline-flex items-center gap-1.5">
      {warmer ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
      {Math.abs(difference)}° {warmer ? "warmer" : "colder"} than this time yesterday
    </span>
  );
}

function RiskBreakdownCard({ prediction }: { prediction: PredictionResult }) {
  return (
    <section className="rounded-lg bg-white p-5 shadow-panel md:p-7">
      <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-ink">
        <Gauge className="h-5 w-5 text-bay" />
        Risk Score Breakdown
      </h2>
      <div className="space-y-3">
        {prediction.scoreBreakdown.map((item) => (
          <div key={`${item.label}-${item.points}`} className="flex items-center justify-between gap-4 rounded-lg bg-ice px-4 py-3">
            <span className="text-sm font-medium text-slate-700">{item.label}</span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.points < 0 ? "bg-blue-100 text-blue-800" : "bg-white text-ink"}`}>
              {item.points > 0 ? "+" : ""}
              {item.points}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

const hourLabel = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric" });
const dayLabel = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" });

function HourlyTimeline({ weather }: { weather: WeatherSummary }) {
  const hours = weather.hourlyForecast.slice(0, 12);
  const localTime = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", hour: "numeric", hourCycle: "h23"
  });
  const nextFreezing = hours.find((hour) => hour.temperatureF <= 32);
  const nextPrecipitation = hours.find((hour) => (hour.precipitationChance ?? -1) >= 60);

  return (
    <section id="hourly-forecast" className="scroll-mt-24 bg-white py-7">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="hourly-heading" className="text-xl font-bold text-ink">Weather through the day</h2>
        {nextPrecipitation && (
          <p className="text-sm text-slate-600">
            {simpleForecast(nextPrecipitation.shortForecast, nextPrecipitation.precipitationChance)}
            {" · "}<span className="font-semibold text-ink">{nextPrecipitation === hours[0] ? "Now" : hourLabel.format(new Date(nextPrecipitation.time))}</span>
          </p>
        )}
      </div>
      {hours.length === 0 ? <p className="text-sm text-slate-600">Hourly forecast unavailable.</p> : (
      <div role="region" aria-labelledby="hourly-heading" tabIndex={0} className="-mx-1 snap-x overflow-x-auto px-1 pb-3">
        <ol className="flex w-max min-w-full gap-2">
        {hours.map((hour, index) => {
          const date = new Date(hour.time);
          const parts = localTime.formatToParts(date);
          const weekday = parts.find((part) => part.type === "weekday")?.value;
          const clockHour = Number(parts.find((part) => part.type === "hour")?.value);
          const weekdayTravel = weekday !== "Sat" && weekday !== "Sun";
          const window = weekdayTravel && clockHour >= 5 && clockHour < 9 ? "Morning travel" :
            weekdayTravel && clockHour >= 14 && clockHour < 17 ? "Afternoon travel" : null;
          const newDay = index === 0 || clockHour === 0;
          const firstFreeze = hour === nextFreezing;
          const wind = windWords(hour.windSpeed, hour.windGust);
          const wet = wetWeather(hour.precipitationChance, hour.shortForecast);
          return (
          <li key={hour.time} className={`w-32 shrink-0 snap-start rounded-xl border px-3.5 py-3 ${firstFreeze ? "border-sky-300 bg-sky-50" : window ? "border-blue-100 bg-ice" : "border-slate-200 bg-white"}`}>
            <div className="flex items-baseline justify-between gap-1">
              <time dateTime={hour.time} className="text-sm font-bold text-ink">{index === 0 ? "Now" : hourLabel.format(date)}</time>
              {newDay && <span className="text-[11px] font-semibold uppercase text-slate-500">{dayLabel.format(date)}</span>}
            </div>
            <div className="mt-1 min-h-4 text-[11px] font-semibold leading-4 text-bay">
              {firstFreeze ? <span className="inline-flex items-center gap-1 text-sky-700"><Snowflake aria-hidden="true" className="h-3 w-3" />First freeze</span> : window}
            </div>
            <div className="mt-1.5 text-2xl font-bold text-ink">{hour.temperatureF}°</div>
            <p className="mt-0.5 min-h-10 text-sm leading-5 text-slate-600">{simpleForecast(hour.shortForecast, hour.precipitationChance)}</p>
            <div className="mt-2 text-xs font-medium text-slate-600">
              <WeatherDetail detail={[wet.detail, wind.detail].filter(Boolean).join(" · ")}>{wind.label}</WeatherDetail>
            </div>
          </li>
        );})}
        </ol>
      </div>
      )}
    </section>
  );
}

function statusDotClass(status: string) {
  if (/clos|cancel/i.test(status)) return "bg-red-400";
  if (/delay|early|dismiss|virtual|modif/i.test(status)) return "bg-amber-300";
  if (/normal|open/i.test(status)) return "bg-emerald-400";
  return "bg-slate-300";
}

function predictionBadgeClass(riskLevel: PredictionResult["riskLevel"]) {
  switch (riskLevel) {
    case "High":
      return "bg-red-100 text-red-800 ring-red-200";
    case "Medium":
      return "bg-yellow-100 text-yellow-900 ring-yellow-200";
    default:
      return "bg-emerald-100 text-emerald-800 ring-emerald-200";
  }
}

function outlookBadgeClass(level: "Low" | "Medium" | "High") {
  switch (level) {
    case "High":
      return "bg-red-100 text-red-800";
    case "Medium":
      return "bg-amber-100 text-amber-900";
    default:
      return "bg-emerald-100 text-emerald-800";
  }
}

function outlookCardClass(level: "Low" | "Medium" | "High") {
  switch (level) {
    case "High":
      return "border-red-200 bg-red-50";
    case "Medium":
      return "border-amber-200 bg-amber-50";
    default:
      return "border-slate-200 bg-ice";
  }
}

// Card shading deepens with expected rainfall: light sky to deep blue.
const rainTheme: Record<RainTier, { card: string; dark: boolean; swatch: string; name: string }> = {
  none: { card: "border-slate-200 bg-ice", dark: false, swatch: "bg-ice border-slate-300", name: "Dry" },
  light: { card: "border-sky-200 bg-sky-50", dark: false, swatch: "bg-sky-50 border-sky-200", name: "Light" },
  moderate: { card: "border-sky-300 bg-sky-200", dark: false, swatch: "bg-sky-200 border-sky-300", name: "Steady" },
  heavy: { card: "border-blue-500 bg-blue-400", dark: false, swatch: "bg-blue-400 border-blue-500", name: "Heavy" },
  "very-heavy": { card: "border-blue-950 bg-blue-900", dark: true, swatch: "bg-blue-900 border-blue-950", name: "Very heavy" }
};

type OutlookEntry = SchoolDayOutlookPoint & {
  key: string;
  event: CalendarEvent | null;
  occasion: string | null;
};

function annotate(points: SchoolDayOutlookPoint[], slug: string): OutlookEntry[] {
  return points.map((point) => {
    const key = easternDateKey(new Date(point.date));
    return { ...point, key, event: calendarEventOn(slug, key), occasion: occasionName(key) };
  });
}

function entryCardClass(entry: OutlookEntry) {
  const tier = entry.rain?.tier ?? "none";
  if (entry.impactLevel !== "Low") return { className: outlookCardClass(entry.impactLevel), dark: false };
  if (tier !== "none") return { className: rainTheme[tier].card, dark: rainTheme[tier].dark };
  if (isSchoolOff(entry.event)) return { className: "border-violet-200 bg-violet-50", dark: false };
  return { className: outlookCardClass("Low"), dark: false };
}

function OutlookBadge({ entry, dark }: { entry: OutlookEntry; dark: boolean }) {
  if (isSchoolOff(entry.event)) {
    return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${dark ? "bg-violet-200 text-violet-950" : "bg-violet-100 text-violet-900"}`}>No school</span>;
  }
  if (entry.event?.kind === "early") {
    return <span className="whitespace-nowrap rounded-full bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-900">Early dismissal</span>;
  }
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${outlookBadgeClass(entry.impactLevel)}`}>{entry.impactLevel}</span>;
}

function RainRow({ rain, dark }: { rain: RainInfo; dark: boolean }) {
  if (rain.tier === "none") return null;
  const amount = formatInches(rain.inchesLow, rain.inchesHigh);
  return (
    <div className={`mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold ${dark ? "text-white" : "text-blue-950"}`}>
      <span aria-hidden="true" className="flex gap-0.5">
        {[1, 2, 3, 4].map((n) => (
          <Droplets key={n} className={`h-3.5 w-3.5 ${n <= rain.drops ? "" : "opacity-25"}`} />
        ))}
      </span>
      <span>{rain.label}{amount ? ` · ${amount}` : ""}</span>
    </div>
  );
}

function BreakStrip({ win, todayKey, slug }: { win: BreakWindow; todayKey: string; slug: string }) {
  let lastSchoolDay = addDays(win.start, -1);
  for (let guard = 0; guard < 10 && !isSchoolDay(slug, lastSchoolDay); guard += 1) lastSchoolDay = addDays(lastSchoolDay, -1);
  const dots: string[] = [];
  for (let key = addDays(win.start, -2); key <= win.reopens && dots.length < 24; key = addDays(key, 1)) dots.push(key);
  const lead = win.dayNumber === 0
    ? `Break begins ${formatDayKey(win.start)}. Last school day is ${formatDayKey(lastSchoolDay)}.`
    : `Day ${win.dayNumber} of ${win.totalDays} · schools closed through ${formatDayKey(win.end)}.`;

  return (
    <div className="mb-5 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 via-sky-50 to-ice p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-violet-800">{win.label}</p>
          <p className="mt-1 text-lg font-extrabold text-ink">Schools reopen {formatDayKey(win.reopens)}</p>
          <p className="mt-0.5 text-sm text-slate-600">{lead}</p>
        </div>
        <p className="text-left sm:text-right">
          <span className="block text-3xl font-extrabold leading-none text-violet-800">{win.daysUntilReopen}</span>
          <span className="text-xs font-semibold text-slate-600">{win.daysUntilReopen === 1 ? "day until school" : "days until school"}</span>
        </p>
      </div>
      <div aria-hidden="true" className="mt-4 flex flex-wrap items-center gap-1.5">
        {dots.map((key) => {
          const isToday = key === todayKey;
          const schoolDay = isSchoolDay(slug, key);
          const color = isToday ? "bg-blue-600 ring-2 ring-blue-300" : schoolDay ? "bg-emerald-400" : key < todayKey ? "bg-violet-200" : "bg-violet-500";
          return <span key={key} title={formatDayKey(key)} className={`rounded-full ${isToday ? "h-4 w-4" : "h-3 w-3"} ${color}`} />;
        })}
        <span className="ml-2 text-[11px] font-semibold text-slate-600">green = school · purple = break · blue = today</span>
      </div>
      <p className="sr-only">{lead} Schools reopen {formatDayKey(win.reopens)}, in {win.daysUntilReopen} days.</p>
    </div>
  );
}

function FiveDaySchoolOutlook({ weather, slug = "howard" }: { weather: WeatherSummary; slug?: string }) {
  const todayKey = easternDateKey(new Date());
  const win = activeBreak(slug, todayKey);
  const source = win ? (weather.dailyOutlook?.length ? weather.dailyOutlook : weather.schoolDayOutlook ?? []) : weather.schoolDayOutlook ?? [];
  const days = annotate(source, slug);
  const heavy = days.filter((day) => day.rain && (day.rain.tier === "heavy" || day.rain.tier === "very-heavy"));
  const wettest = heavy.reduce<OutlookEntry | null>((best, day) => ((day.rain?.inchesHigh ?? 0) > (best?.rain?.inchesHigh ?? -1) ? day : best), null);
  let lastSchoolDay = "";
  if (win) {
    lastSchoolDay = addDays(win.start, -1);
    for (let guard = 0; guard < 10 && !isSchoolDay(slug, lastSchoolDay); guard += 1) lastSchoolDay = addDays(lastSchoolDay, -1);
  }
  const Icon = win ? (/spring/i.test(win.label) ? Flower2 : Snowflake) : CalendarDays;

  return (
    <section className="bg-white py-7">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-bay">{win ? "Holiday planning" : "School-week planning"}</p>
          <h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight text-ink md:text-3xl">
            <Icon className="h-6 w-6 text-bay" /> {win ? `${win.label.replace(/\b\w/g, (letter) => letter.toUpperCase())} Outlook` : "Five-Day School Outlook"}
          </h2>
        </div>
        <p className="text-sm text-slate-500">{win ? "Next 7 days · weather and school calendar" : "Weather impact only · NWS forecast"}</p>
      </div>

      {win ? <BreakStrip win={win} todayKey={todayKey} slug={slug} /> : null}

      {wettest ? (
        <div role="note" className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-300 bg-blue-50 p-4 text-blue-950">
          <Droplets aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <p className="text-sm leading-6">
            <strong className="font-bold">{wettest.rain?.label} in the forecast{heavy.length > 1 ? ` for ${heavy.map((day) => day.dayName).join(" and ")}` : ` for ${wettest.dayName}`}.</strong>{" "}
            {formatInches(wettest.rain?.inchesLow ?? null, wettest.rain?.inchesHigh ?? null) ? `Totals of ${formatInches(wettest.rain?.inchesLow ?? null, wettest.rain?.inchesHigh ?? null)} are possible. ` : ""}
            Expect ponding and slower travel. Check the latest National Weather Service alerts before heading out.
          </p>
        </div>
      ) : null}

      {days.length ? (
        <div className={`grid gap-3 sm:grid-cols-2 ${win ? "lg:grid-cols-4 xl:grid-cols-7" : "lg:grid-cols-5"}`}>
          {days.map((day) => {
            const { className, dark } = entryCardClass(day);
            const off = isSchoolOff(day.event);
            const baseNote = off ? [day.occasion, day.event?.label].filter(Boolean).join(" · ") : day.event?.kind === "early" ? day.event.label : day.impactReason;
            const milestone = win && day.key === lastSchoolDay ? `Last school day before ${win.label.toLowerCase()}. ` : win && day.key === win.reopens ? "Schools reopen. " : "";
            const note = `${milestone}${baseNote}`;
            return (
              <article key={day.date} className={`flex flex-col rounded-2xl border p-4 lg:min-h-64 ${className} ${dark ? "text-white" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className={`font-black ${dark ? "text-white" : "text-ink"}`}>{day.dayName}</h3>
                    <p className={`mt-0.5 text-xs ${dark ? "text-blue-100" : "text-slate-600"}`}>{compactTime(day.date).split(",")[0]}</p>
                  </div>
                  <OutlookBadge entry={day} dark={dark} />
                </div>
                <p className={`mt-3 text-3xl font-extrabold lg:mt-5 ${dark ? "text-white" : "text-ink"}`}>{day.temperatureF}°</p>
                <div className={`mt-1 text-sm font-semibold leading-5 ${dark ? "text-blue-50" : "text-slate-700"}`}>
                  <WeatherDetail detail={wetWeather(day.precipitationChance, day.shortForecast).detail}>
                    {simpleForecast(day.shortForecast, day.precipitationChance)}
                  </WeatherDetail>
                </div>
                {day.rain ? <RainRow rain={day.rain} dark={dark} /> : null}
                <p className={`mt-auto pt-3 text-xs leading-5 lg:pt-5 ${dark ? "text-blue-100" : "text-slate-700"}`}>{note}</p>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg bg-ice p-4 text-sm text-slate-600">The school-day outlook is temporarily unavailable.</p>
      )}

      <ul aria-label="Rain shading key" className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
        <li className="font-semibold text-slate-700">Rain shading:</li>
        {(["light", "moderate", "heavy", "very-heavy"] as const).map((tier) => (
          <li key={tier} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-3 w-5 rounded-sm border ${rainTheme[tier].swatch}`} />
            {rainTheme[tier].name}
          </li>
        ))}
      </ul>
    </section>
  );
}

function compactTime(value: string | null | undefined) {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York"
  }).format(new Date(value));
}

function airQualityMeaning(index: number): { label: string; meaning: string } {
  if (index <= 50) return { label: "Good", meaning: "Air pollution poses little or no risk." };
  if (index <= 100) return { label: "Moderate", meaning: "Air quality is acceptable for most people. Those unusually sensitive to air pollution may still be affected." };
  if (index <= 150) return { label: "Unhealthy for sensitive groups", meaning: "People sensitive to air pollution may be affected, especially during outdoor activity." };
  if (index <= 200) return { label: "Unhealthy", meaning: "Anyone may be affected, with greater risk for sensitive groups." };
  if (index <= 300) return { label: "Very unhealthy", meaning: "Air pollution poses an increased health risk for everyone." };
  return { label: "Hazardous", meaning: "Everyone is more likely to experience health effects from air pollution." };
}

function DistrictStatusCard({ status, isHoward, note }: { status: LoadState<HcpssStatus>; isHoward: boolean; note: string | null }) {
  return (
    <section className="bg-white py-7 lg:pr-10">
      <div className="mb-5 flex items-start gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-bay">
            <School className="h-4 w-4" />
            Official {isHoward ? "HCPSS" : "District"} Status
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">
            {status.ok ? status.data.operationStatus : "Status unavailable"}
          </h2>
        </div>
      </div>

      {status.ok ? (
        <>
          {!status.data.heading.toLowerCase().includes(status.data.operationStatus.toLowerCase()) && (
            <p className="mb-3 text-lg font-medium text-slate-700">{status.data.heading}</p>
          )}
          <p className="leading-7 text-slate-600">{status.data.message.replace(/\s+[-–—]\s*$/, "")}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-slate-600">
            <span>Update date: {status.data.updateDate ?? "Not listed"}</span>
            <a href={status.data.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 font-semibold text-ink no-underline transition hover:border-blue-200 hover:bg-ice">
              Official source <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" /><span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </>
      ) : (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          The official HCPSS status page could not be reached. {status.error}
        </p>
      )}
      {note ? (
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2.5 text-sm leading-6 text-violet-950">
          <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
          {note}
        </p>
      ) : null}
    </section>
  );
}

function WeatherCard({ weather, county }: { weather: LoadState<WeatherSummary>; county: string }) {
  if (!weather.ok) {
    return (
      <section className="bg-white py-7">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-ink">
          <CloudSun className="h-5 w-5 text-bay" />
          {county} Weather
        </h2>
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Weather data could not be loaded. {weather.error}
        </p>
      </section>
    );
  }

  const data = weather.data;
  const snowMentioned = [
    data.shortForecast, data.detailedForecast, data.overnightForecast, data.morningForecast,
    ...data.hourlyForecast.map(({ shortForecast }) => shortForecast),
    ...data.alerts.map(({ event }) => event)
  ].some((text) => /\b(?:snow\w*|blizzard|winter storm|winter weather advisory)\b/i.test(text ?? ""));
  const airQuality = data.visualCrossingAirQuality;
  const airQualitySummary = airQuality && airQualityMeaning(airQuality.index);
  const wet = wetWeather(data.precipitationChance, data.shortForecast);
  const condition = simpleForecast(data.shortForecast, data.precipitationChance);
  const repeatsChance = condition === `${wet.label} ${wet.likelihood.toLowerCase()}` ||
    condition === `Small chance of ${wet.label.toLowerCase()}`;
  const wind = windWords(data.windSpeed, data.windGust);
  const period = data.forecastPeriod;
  const fullForecast = data.overnightForecast ?? data.morningForecast ?? data.detailedForecast;

  return (
    <section className="bg-white py-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xl font-bold text-ink">
          <CloudSun className="h-5 w-5 shrink-0 text-bay" />
          {county} Weather
        </h2>
        {data.shortForecast && !repeatsChance && (
          <span className="rounded-full bg-frost px-3 py-1 text-sm font-semibold text-bay">
            {condition}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4">
        <Stat
          icon={<Thermometer className="h-4 w-4" />}
          label="Low, next 12 hours"
          value={data.hourlyForecast.length ? `${Math.min(...data.hourlyForecast.slice(0, 12).map((hour) => hour.temperatureF))}°F` : "Unavailable"}
        />
        <Stat
          icon={<CloudSun className="h-4 w-4" />}
          label={wet.label}
          value={<WeatherDetail detail={wet.detail}>{wet.likelihood}</WeatherDetail>}
        />
        <Stat
          icon={<Snowflake className="h-4 w-4" />}
          label="Snowfall"
          value={data.expectedSnowfallInches === null
            ? snowMentioned ? "Amount not reported" : "None expected"
            : `${data.expectedSnowfallInches} in`}
        />
        <Stat
          icon={<Wind className="h-4 w-4" />}
          label="Wind"
          value={<WeatherDetail detail={wind.detail}>{wind.label}</WeatherDetail>}
        />
      </div>

      <div className="mt-5 space-y-4">
        {(period || (airQuality && airQualitySummary)) && (
          <div className={`grid gap-5 ${period && airQuality && airQualitySummary ? "md:grid-cols-2 md:gap-8" : ""}`}>
            {period && (
              <div>
                <h3 className="mb-2 text-base font-bold text-ink">
                  {period.name} · {period.isDaytime ? "High" : "Low"} {period.temperatureF}°F
                </h3>
                <p className="text-sm leading-6 text-slate-700">
                  {forecastTakeaway(period.shortForecast, period.precipitationChance, fullForecast)}
                </p>
                {fullForecast && (
                  <details className="mt-1 text-sm">
                    <summary className="w-fit cursor-pointer font-semibold text-bay">Full forecast</summary>
                    <p className="mt-2 leading-6 text-slate-600">{fullForecast}</p>
                  </details>
                )}
              </div>
            )}
            {airQuality && airQualitySummary && (
              <div>
                <h3 className="mb-2 text-base font-bold text-ink">Air quality: {airQualitySummary.label}</h3>
                <p className="text-sm leading-6 text-slate-700">{airQualitySummary.meaning}</p>
                <a href="https://www.airnow.gov/aqi/aqi-basics/" className="mt-1 inline-block text-xs font-semibold text-bay underline">AQI {airQuality.index}</a>
              </div>
            )}
          </div>
        )}
        {data.alerts.length > 0 && <div id="weather-alerts" className="scroll-mt-32">
          <h3 className="mb-2 text-base font-bold text-ink">
            Weather alerts
          </h3>
            <div className="space-y-2">
              {data.alerts.map((alert) => {
                const fields = [...alert.description.matchAll(/^[ \t]*\*?[ \t]*(WHAT|HAZARDS?|WHERE|WHEN|TIMING|IMPACTS?|ADDITIONAL DETAILS)(?:\.\.\.|:)([\s\S]*?)(?=\n[ \t]*\*|\n[ \t]*(?:WHAT|HAZARDS?|WHERE|WHEN|TIMING|IMPACTS?|ADDITIONAL DETAILS)(?:\.\.\.|:)|(?![\s\S]))/gim)];
                const readField = (label: string) => fields.find((field) => field[1].toUpperCase() === label)?.[2].replace(/\s+/g, " ").trim();
                const prose = alert.description.slice(0, fields[0]?.index ?? alert.description.length)
                  .trim().split(/\n\s*\n/).map((paragraph) => paragraph.replace(/\s+/g, " "))
                  .find((paragraph) => paragraph && !/^(?:\.{2,}|(?:until|through|from|valid until|in effect)\b)/i.test(paragraph));
                const wildfireRisk = alert.event === "Special Weather Statement" &&
                  /\b(?:wildfires?|fire danger|fire weather|fire spread|outdoor fires?|brush fires?)\b/i.test(alert.description);
                const title = wildfireRisk ? "Wildfire risk" : alert.event;
                const hazard = readField("WHAT") || readField("HAZARD") || readField("HAZARDS") || readField("IMPACTS") || readField("IMPACT") || prose || readField("ADDITIONAL DETAILS") || "";
                const brief = hazard.match(/^.{1,240}?[.!?](?=\s+[A-Z]|$)/)?.[0] ?? (hazard.length <= 240 ? hazard : "");
                const timing = readField("WHEN") || readField("TIMING");
                return (
                <article key={`${alert.event}-${alert.headline}-${alert.description}`} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  <h4 className="font-semibold">{title}</h4>
                  {!wildfireRisk && !brief && alert.headline.trim() && !alert.headline.trim().toLowerCase().startsWith(alert.event.trim().toLowerCase()) && (
                    <p className="mt-1">{alert.headline}</p>
                  )}
                  {brief && <p className="mt-1 leading-6">{brief}</p>}
                  {timing && <p className="mt-1 leading-6"><strong>When:</strong> {timing}</p>}
                  {alert.description.trim() && (
                    <details className="mt-2">
                      <summary className="cursor-pointer font-semibold">Full National Weather Service statement</summary>
                      <p className="mt-2 whitespace-pre-line break-words leading-6">{alert.description.trim()}</p>
                    </details>
                  )}
                </article>
                );
              })}
            </div>
        </div>}
      </div>

      <p className="mt-6 text-xs leading-5 text-slate-600">
        Forecasts and alerts: National Weather Service
        {(data.yesterdayTemperatureSource === "Visual Crossing" || airQuality) ? (
          <>
            {" · "}Historical weather and air quality:{" "}
            <a href="https://www.visualcrossing.com/" target="_blank" rel="noreferrer" className="font-semibold text-bay hover:underline">
              Visual Crossing Weather
            </a>
          </>
        ) : null}
      </p>
    </section>
  );
}

function PredictionCard({ prediction }: { prediction: LoadState<PredictionResult> }) {
  return (
    <section className="bg-white py-7 lg:pl-8">
      <h2 className="mb-5 flex items-center gap-2 text-xl font-bold text-ink">
        <Gauge className="h-5 w-5 text-bay" />
        Prediction
      </h2>

      {prediction.ok ? (
        <>
          <div className="mb-5 flex flex-col gap-4 rounded-lg bg-navy p-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-blue-100">Weather-based estimate</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <p className="text-2xl font-bold">{prediction.data.label}</p>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${predictionBadgeClass(prediction.data.riskLevel)}`}>
                  {prediction.data.riskLevel} risk
                </span>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-sm text-blue-100">Weather impact score</p>
              <p className="text-3xl font-bold">{prediction.data.confidence}<span className="text-base font-medium"> / 100</span></p>
              <p className="text-sm text-blue-100">{prediction.data.riskLevel} risk</p>
            </div>
          </div>

          <div className="mb-5 rounded-lg bg-ice p-4">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Top factors</h3>
            <ul className="space-y-2">
              {prediction.data.topFactors.map((factor) => (
                <li key={factor} className="flex gap-2 text-sm leading-6 text-slate-700">
                  <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-warning" />
                  <span>{factor}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="leading-7 text-slate-600">{prediction.data.explanation}</p>
          <Link href="/predictions" className="mt-5 inline-flex items-center font-bold text-bay hover:underline">
            See how this prediction is made
          </Link>
        </>
      ) : (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Prediction could not be created. {prediction.error}
        </p>
      )}
    </section>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ county?: string }> }) {
  const requestedCounty = (await searchParams).county;
  const explicitCounty = requestedCounty ? getMarylandDistrict(requestedCounty) : undefined;
  const district = explicitCounty ?? getMarylandDistrict("howard")!;
  const isHoward = district.slug === "howard";
  const [status, weather] = await Promise.all([
    safeLoad(async () => {
      if (isHoward) return getHcpssStatus();
      const operation = await getMarylandDistrictStatus(district.slug);
      if (!operation) throw new Error("District status is unavailable.");
      return {
        heading: `${district.county} school operations`,
        updateDate: operation.lastUpdated,
        operationStatus: operation.status,
        message: operation.matchedText ?? `Check the official ${district.district} source for additional details.`,
        sourceUrl: operation.statusUrl,
        fetchedAt: operation.checkedAt
      } satisfies HcpssStatus;
    }),
    safeLoad(() => getWeatherSummary({ latitude: district.latitude, longitude: district.longitude, location: district.county, forecastHours: 96 }))
  ]);
  const prediction: LoadState<PredictionResult> = weather.ok
    ? {
        ok: true,
        data: (await createStoredImpactPrediction({
          weather: weather.data,
          districtSlug: district.slug,
          county: district.county
        })).prediction
      }
    : { ok: false, error: weather.error };

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen w-full bg-white pb-0">
      <PageTabs active="dashboard" routeCounty={explicitCounty?.slug} />
      {ANNOUNCEMENTS_ENABLED && <DashboardAnnouncement />}
      {weather.ok && weather.data.alerts.length > 0 && (
        <WeatherAlertPopup
          key={JSON.stringify([district.slug, weather.data.alerts.map(({ event, headline, description }) => [event, headline, description])])}
          county={district.county}
          events={weather.data.alerts.map(({ event }) => event)}
        />
      )}

      <header className="home-hero relative overflow-hidden bg-navy px-5 py-6 text-white sm:px-8 sm:py-12 lg:px-12 lg:py-16">
        <Image
          src="/photography/howard-county-winter-sunset.jpg"
          alt="Snow-covered Howard County landscape beneath a winter sunset"
          fill
          priority
          sizes="100vw"
          className="dashboard-skyline object-cover object-[64%_58%] sm:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#091b36]/95 via-[#102f5c]/75 to-[#12305f]/35" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#091b36]/80 via-[#091b36]/30 to-transparent lg:hidden" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-[#0a2f66] sm:h-16" />
        <div className="relative z-10 mx-auto grid w-full min-w-0 max-w-7xl items-center gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16">
          <div>
            <h1 className="dashboard-headline max-w-3xl text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">By students. For students.</h1>
            <p className="mt-4 hidden max-w-xl text-lg leading-7 text-blue-100 sm:block">Live weather and school-delay outlook for Maryland students and families.</p>
            <Link href={`/commute?county=${encodeURIComponent(district.slug)}`} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-md bg-white px-5 py-3 font-bold text-navy transition hover:bg-blue-50 sm:mt-7">
              Check your commute <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>

          <div key={district.slug} className="county-data-in rounded-2xl border border-white/20 bg-white/10 p-4 shadow-2xl shadow-black/20 backdrop-blur-md sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="whitespace-nowrap text-xs font-bold uppercase tracking-[0.08em] text-blue-200">Right now</p>
              <CountyPreference variant="hero" counties={marylandDistricts.map(({ slug, county }) => ({ slug, county }))} selected={district.slug} explicitCounty={Boolean(explicitCounty)} />
            </div>
            <div className="mt-3 flex items-end gap-3 sm:mt-4">
              <p className="text-6xl font-extrabold leading-none tracking-tight">
                {weather.ok && weather.data.currentTemperatureF !== null ? `${weather.data.currentTemperatureF}°` : "--"}
              </p>
              <p className="pb-1 text-base font-semibold text-blue-50">{weather.ok ? simpleForecast(weather.data.shortForecast, weather.data.precipitationChance) : "Weather unavailable"}</p>
            </div>
            {weather.ok ? (
              <p className="mt-2 text-sm font-medium text-blue-100">
                <TemperatureComparison weather={weather.data} />
              </p>
            ) : null}
            <div className="mt-4 border-t border-white/15 pt-3 sm:mt-5 sm:pt-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-blue-200">{isHoward ? "HCPSS" : district.district} status</p>
              <p className="mt-1.5 flex items-center gap-2 text-xl font-bold leading-tight">
                <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusDotClass(status.ok ? status.data.operationStatus : "")}`} />
                {status.ok ? status.data.operationStatus : "Unavailable"}
              </p>
              <p className="mt-1 text-sm text-blue-100">Updated {formatTime(status.ok ? status.data.fetchedAt : undefined)}</p>
            </div>
          </div>
        </div>
      </header>

      <section id="endorsement" aria-label="Endorsement from NOAA" className="relative overflow-hidden bg-[#0a2f66] text-white">
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#0a2f66] via-[#0b4a8f] to-[#0a2f66]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-12 bg-gradient-to-b from-transparent to-white" />
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full opacity-[0.16]" viewBox="0 0 1200 200" preserveAspectRatio="xMidYMid slice" fill="none" stroke="white" strokeWidth="1.2">
          <circle cx="1020" cy="250" r="120" />
          <circle cx="1020" cy="250" r="190" />
          <circle cx="1020" cy="250" r="260" />
          <circle cx="1020" cy="250" r="330" />
          <path d="M0 150 C 150 110, 300 190, 450 150 S 750 110, 900 150 S 1100 190, 1200 140" />
          <path d="M0 175 C 150 135, 300 215, 450 175 S 750 135, 900 175 S 1100 215, 1200 165" />
          <path d="M0 125 C 150 85, 300 165, 450 125 S 750 85, 900 125 S 1100 165, 1200 115" />
        </svg>
        <figure className="relative z-[2] mx-auto grid max-w-7xl grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 px-5 pb-10 pt-5 sm:gap-x-6 sm:gap-y-1 sm:px-8 sm:pb-11 sm:pt-6 lg:px-12">
          <Image
            src="https://www.noaa.gov/sites/default/files/styles/square_width_325/public/legacy/image/2019/Jun/LK%20Photo%201.png?h=6029cfec&itok=pCsYJ4Tv"
            alt=""
            width={96}
            height={96}
            unoptimized
            className="col-start-1 row-start-1 aspect-square h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white/70 sm:row-span-2 sm:h-20 sm:w-20 lg:h-24 lg:w-24"
          />
          <blockquote className="col-span-2 row-start-2 max-w-4xl text-sm font-medium leading-6 text-white sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:text-base sm:leading-7 lg:text-[1.05rem]">
            <p>&ldquo;Through its <strong className="rounded bg-white/15 px-1 font-bold text-white box-decoration-clone">innovative, student-led</strong> approach, HoCo Weather Channel <strong className="rounded bg-white/15 px-1 font-bold text-white box-decoration-clone">effectively delivers timely weather information</strong> to young people, an <strong className="rounded bg-white/15 px-1 font-bold text-white box-decoration-clone">underserved audience</strong> that is frequently overlooked by official weather communications.&rdquo;</p>
          </blockquote>
          <figcaption className="col-start-2 row-start-1 text-xs leading-5 text-blue-100 sm:row-start-2 sm:text-sm">
            <a href="https://www.noaa.gov/education/our-people/louisa-koch" className="font-bold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">Louisa Koch</a>
            <span aria-hidden="true" className="hidden sm:inline"> · </span>
            <span className="block sm:inline">NOAA Director of Education</span>
          </figcaption>
        </figure>
      </section>

      <div id="today" className="page-content scroll-mt-28">
        <div key={district.slug} className="county-data-in">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
          <DistrictStatusCard status={status} isHoward={isHoward} note={calendarNote(district.slug, easternDateKey(new Date()))} />
          <PredictionCard prediction={prediction} />
        </div>
        <WeatherCard weather={weather} county={district.county} />
        {weather.ok ? <HourlyTimeline weather={weather.data} /> : null}
        {weather.ok ? <FiveDaySchoolOutlook weather={weather.data} slug={district.slug} /> : null}
        </div>
        <LiveRadar />
      </div>

      <section className="page-content bg-white py-16 md:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-bay">Partners</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Built with trusted institutions.</h2>
          <p className="mt-3 text-base leading-7 text-slate-600">HoCo Weather Channel works with school systems, weather companies, and data providers to strengthen forecasts, school-impact analysis, and weather literacy.</p>
        </div>
        <div className="mt-10">
          <PartnershipSelector homepage />
        </div>
      </section>

      <section className="border-t border-slate-200 bg-white px-5 py-16 sm:px-8 md:py-20 lg:px-12">
        <div className="mx-auto max-w-7xl text-center">
          <h2 className="mx-auto max-w-4xl text-balance text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl lg:text-[2.75rem]">
            <span className="block">Weather models forecast the atmosphere.</span>
            <span className="mt-2 block text-bay">We forecast its impact on people.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-slate-600">
            HoCo Weather Channel is building the next generation of weather intelligence: a layer that tells people what the forecast means for the decisions they face, without making them interpret it themselves.
          </p>

          <div className="mt-12 grid gap-4 text-left md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-ice p-6">
              <h3 className="text-xl font-bold text-ink">Weather Data</h3>
              <p className="mt-2 leading-7 text-slate-600">Bring forecasts, alerts, and local observations together to show what is changing and when.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-ice p-6">
              <h3 className="text-xl font-bold text-ink">Impact Intelligence</h3>
              <p className="mt-2 leading-7 text-slate-600">Evaluate snowfall, freezing rain, temperature, wind, active alerts, and conditions during the 5–9 AM school commute.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-ice p-6">
              <h3 className="text-xl font-bold text-ink">Community Guidance</h3>
              <p className="mt-2 leading-7 text-slate-600">Produce school-operation predictions, morning commute risk scores, and a factor-by-factor explanation.</p>
            </div>
          </div>

          <Link href="/predictions" className="mt-10 inline-flex min-h-12 items-center gap-2 rounded-md bg-navy px-6 py-3 font-bold text-white transition hover:bg-blue-900">
            Explore the impact model <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
