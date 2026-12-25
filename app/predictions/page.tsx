import { PageTabs } from "@/components/PageTabs";
import { PageHero } from "@/components/PageHero";
import { Info, Minus, Plus } from "lucide-react";
import { createStoredImpactPrediction } from "@/lib/impact-service";
import { getMarylandDistrict } from "@/lib/maryland-districts";
import { getWeatherSummary } from "@/lib/weather";
import type { PredictionResult } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Predictions | HoCo Weather Channel",
  description: "Current school-operation prediction and a transparent explanation of the weather-based model.",
  alternates: { canonical: "/predictions" },
  openGraph: {
    title: "Predictions | HoCo Weather Channel",
    description: "Current school-operation prediction and a transparent explanation of the weather-based model.",
    url: "/predictions",
    images: ["/photography/howard-county-winter-sunset.webp"]
  },
  twitter: { card: "summary_large_image" }
};

const predictionHistory = [
  { date: "March 16, 2026", prediction: "Early Dismissal", confidence: 90, outcome: "Early Dismissal" },
  { date: "March 2, 2026", prediction: "Delay", confidence: 55, outcome: "Delay" },
  { date: "February 24, 2026", prediction: "Normal Operations", confidence: 85, outcome: "Normal Operations" },
  { date: "February 23, 2026", prediction: "Closure", confidence: 90, outcome: "Closure" },
  { date: "February 3, 2026", prediction: "Delay", confidence: 70, outcome: "Delay" },
  { date: "February 2, 2026", prediction: "Delay", confidence: 75, outcome: "Delay" },
  { date: "January 30, 2026", prediction: "Closure", confidence: 90, outcome: "Closure" },
  { date: "January 29, 2026", prediction: "Closure", confidence: 95, outcome: "Closure" },
  { date: "January 28, 2026", prediction: "Closure", confidence: 85, outcome: "Closure" }
];

function badgeClass(riskLevel: PredictionResult["riskLevel"]) {
  if (riskLevel === "High") return "bg-red-100 text-red-800";
  if (riskLevel === "Medium") return "bg-yellow-100 text-yellow-900";
  return "bg-emerald-100 text-emerald-800";
}

export default async function PredictionsPage({ searchParams }: { searchParams: Promise<{ county?: string }> }) {
  let prediction: PredictionResult | null = null;
  let schoolDate: string | null = null;
  let error: string | null = null;
  const requestedCounty = (await searchParams).county ?? "howard";
  const district = getMarylandDistrict(requestedCounty) ?? getMarylandDistrict("howard")!;

  try {
    const weather = await getWeatherSummary({ latitude: district.latitude, longitude: district.longitude, location: district.county, forecastHours: 96 });
    const run = await createStoredImpactPrediction({
      weather,
      districtSlug: district.slug,
      county: district.county
    });
    prediction = run.prediction;
    schoolDate = new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" })
      .format(new Date(`${run.targetDate}T00:00:00Z`));
  } catch (caught) {
    error = caught instanceof Error ? caught.message : "Prediction data could not be loaded.";
  }

  return (
    <main id="main-content" tabIndex={-1} className="integrated-page min-h-screen w-full pb-8">
      <PageTabs active="predictions" />

      <PageHero title="Predictions" description="See whether local weather could delay or close schools, and what drives our prediction." />
      <section aria-labelledby="current-school-prediction" className="mx-auto max-w-3xl px-5 pt-8 text-center sm:px-8 sm:pt-10">
        <p className="text-sm font-semibold text-slate-600">{district.county}{schoolDate ? ` · ${schoolDate}` : ""}</p>
        <h2 id="current-school-prediction" className="mt-2 text-3xl font-bold leading-tight text-ink sm:text-4xl">{prediction?.label ?? "School operation prediction unavailable"}</h2>
      </section>
      <aside aria-label="About this prediction" className="mx-5 mt-5 flex items-start gap-2 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm text-ink sm:mx-8 lg:mx-auto lg:max-w-3xl">
        <Info aria-hidden="true" className="h-5 w-5 shrink-0 text-bay" />
        <span>Based on forecast weather. This is not an official school decision.</span>
      </aside>

      {prediction ? (
        <>
          <section className="page-content py-6 sm:py-8">
            <div className="mx-auto grid w-full max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-xl border border-slate-200 bg-white sm:max-w-[calc(100vw-4rem)] lg:max-w-[min(1500px,calc(100vw-6rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div className="min-w-0 bg-navy p-7 text-white sm:p-9">
                <p className="text-sm font-bold uppercase tracking-wide text-blue-200">Impact score</p>
                <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
                  <strong className="text-7xl font-black leading-none sm:text-8xl">{prediction.confidence}</strong>
                  <span className="pb-2 text-xl font-semibold text-blue-200">/ 100</span>
                  <span className={`mb-2 rounded-full px-3 py-1 text-sm font-bold ${badgeClass(prediction.riskLevel)}`}>{prediction.riskLevel} risk</span>
                </div>
                <RiskScale score={prediction.confidence} />
                <h2 className="mt-8 text-2xl font-semibold text-white">Why we made this call</h2>
                <p className="mt-3 text-lg leading-8 text-blue-100">{prediction.explanation}</p>
              </div>

              <div className="min-w-0 p-7 sm:p-9">
                <p className="text-sm font-bold uppercase tracking-wide text-bay">Evidence</p>
                <h3 className="mt-3 text-2xl font-semibold text-ink sm:text-3xl">Weather signals shaping this result</h3>
                <ul className="mt-6 space-y-3">
                  {prediction.topFactors.map((factor) => (
                    <li key={factor} className="flex items-start gap-3 rounded-lg bg-ice px-4 py-3.5">
                      <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-bay" />
                      <p className="text-base font-semibold leading-7 text-slate-700">{factor}</p>
                    </li>
                  ))}
                </ul>
                {prediction.morningCommuteRisk.available !== false && (
                  <div className="mt-8 border-t border-slate-200 pt-6">
                    <ScoreBar label="Morning commute" score={prediction.morningCommuteRisk.score} note={prediction.morningCommuteRisk.label} />
                  </div>
                )}
                <p className="mt-6 text-sm leading-6 text-slate-600">Scores summarize forecast hazards on a scale of 0 to 100. They are not probabilities of a delay or closure.</p>
              </div>
            </div>
          </section>

          <section className="page-content grid gap-5 pb-8 sm:pb-10 lg:grid-cols-2">
            <details className="group self-start bg-blue-50/55 p-6 sm:p-8">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-xl font-bold text-ink">
                Risk score breakdown <span aria-hidden="true" className="text-bay group-open:rotate-45 motion-safe:transition-transform">+</span>
              </summary>
              <div className="score-breakdown-content mt-4 space-y-3">
                {prediction.scoreBreakdown.map((item) => (
                  <div key={`${item.label}-${item.points}`} className="flex items-center justify-between gap-5 bg-white/80 px-5 py-4">
                    <span className="text-sm font-semibold text-slate-700">{item.label}</span>
                    <span className={`text-sm font-black ${item.points < 0 ? "text-blue-700" : "text-ink"}`}>{item.points > 0 ? "+" : ""}{item.points}</span>
                  </div>
                ))}
              </div>
            </details>
            <div className="bg-blue-50/55 p-6 sm:p-8">
              <p className="text-sm font-bold uppercase tracking-wide text-bay">Morning commute</p>
              <h2 className="mt-2 text-3xl font-black text-ink">5 AM–9 AM risk</h2>
              {prediction.morningCommuteRisk.available === false ? <p className="mt-4 text-slate-700">{prediction.morningCommuteRisk.explanation}</p> : <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-3"><span className={`px-3 py-1.5 text-sm font-bold ${badgeClass(prediction.morningCommuteRisk.label)}`}>{prediction.morningCommuteRisk.label}</span><strong className="text-3xl text-ink">{prediction.morningCommuteRisk.score}/100</strong></div>
                <ul className="mt-6 divide-y divide-blue-100">{prediction.morningCommuteRisk.factors.map((factor) => <li key={factor} className="py-3 text-sm leading-6 text-slate-700">{factor}</li>)}</ul>
              </div>}
            </div>
          </section>

          <section className="bg-blue-50/45 page-band">
            <div className="mx-auto max-w-7xl">
              <div className="mx-auto max-w-4xl text-center">
                <p className="text-sm font-bold uppercase tracking-wide text-bay">Methodology</p>
                <h2 className="mt-3 text-3xl font-black text-ink sm:text-4xl">How the model works</h2>
                <p className="mt-4 text-lg leading-8 text-slate-600">The model starts with a low baseline, measures observable weather signals, and converts the total into an operations-risk range.</p>
              </div>
              <div className="mt-10 grid gap-px overflow-hidden bg-blue-100 md:grid-cols-2 xl:grid-cols-4">
                <MethodStep label="Inputs" title="Forecast evidence">Official alerts, temperature, precipitation type and chance, snow, ice, wind, and hourly timing.</MethodStep>
                <MethodStep label="Scoring" title="Weighted impacts">Ice and warning-level hazards carry the most weight. Snow, cold, wind, and precipitation add risk in smaller increments.</MethodStep>
                <MethodStep label="Timing" title="School travel window">The morning commute assessment checks hourly forecasts from 5–9 AM Eastern.</MethodStep>
                <MethodStep label="Output" title="Operations range">The final 0–100 score maps to normal operations, monitoring, delay, early dismissal, or closure ranges.</MethodStep>
              </div>
            </div>
          </section>

          <section className="bg-white page-band">
            <div className="mx-auto max-w-[1400px] text-center">
              <h2 className="text-3xl font-black text-ink sm:text-4xl">2026 Predictions</h2>
              <p className="mx-auto mt-4 max-w-3xl text-base leading-7 text-slate-600">Selected past calls and their recorded outcomes. This is not an accuracy rate or a record of every school day. Final decisions are made by the school district.</p>

              <div className="mt-10 overflow-hidden rounded-xl border border-slate-200 bg-white text-left">
                <div className="hidden grid-cols-[1.2fr_1fr_1fr_1fr] gap-4 border-b border-slate-200 bg-blue-50/60 px-6 py-3.5 text-sm font-bold uppercase tracking-wide text-slate-700 md:grid">
                  <span>Date</span><span>Prediction</span><span>Confidence</span><span>Final outcome</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {predictionHistory.map((entry) => (
                    <li key={entry.date} className="grid gap-3 px-6 py-5 md:grid-cols-[1.2fr_1fr_1fr_1fr] md:items-center md:gap-4">
                      <div><span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Date</span><p className="text-base font-bold text-ink">{entry.date}</p></div>
                      <div><span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Prediction</span><OutcomePill label={entry.prediction} /></div>
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Confidence</span>
                        <div className="flex items-center gap-3"><span className="w-10 text-base font-bold text-ink">{entry.confidence}%</span><span aria-hidden="true" className="h-2 w-24 rounded-full bg-slate-100"><span className="block h-full rounded-full bg-bay" style={{ width: `${entry.confidence}%` }} /></span></div>
                      </div>
                      <div><span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Final outcome</span><OutcomePill label={entry.outcome} /></div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className="bg-red-50 px-5 py-8 text-red-800 sm:px-8"><h2 className="font-bold">Prediction unavailable</h2><p className="mt-2 text-sm">{error}</p></section>
      )}
    <section aria-labelledby="prediction-faq" className="page-content page-section">
      <h2 id="prediction-faq" className="mb-7 text-center text-3xl font-semibold text-ink">Prediction FAQs</h2>
      <div className="mx-auto grid max-w-3xl gap-2">
        {[
          ["Does the prediction tell me whether school is officially closed?", "No. The prediction describes what the weather could mean for school operations in the county and on the date shown. Your district makes the final decision and can consider road checks, bus routes, and conditions at individual schools that the model cannot see. Follow the district's official announcement if it differs from our prediction."],
          ["Is the impact score the chance of a closure?", "No. A score of 52 out of 100 does not mean a 52% chance of closing. The model starts at 12 points, adds weight for factors such as expected snow, freezing rain, and severe warnings, and subtracts points in some cases. The risk score breakdown shows which rules affected the current result."],
          ["Why can freezing rain change the prediction when ordinary rain does not?", "A high chance of rain says how likely precipitation is, not how disruptive it will be. Ordinary rain does not add points on its own. Freezing rain can leave ice on roads and sidewalks, while a flash flood or severe thunderstorm warning can flag a hazard even when no snow is expected."],
          ["How is the morning commute score different?", "The commute score looks specifically at the available hourly forecast from 5 to 9 AM Eastern time. It highlights factors that could affect the trip to school. The school-operations prediction also considers broader signals such as active warnings and expected snow accumulation. Neither score confirms actual road conditions."],
          ["Why might the prediction change?", "Forecasts can shift as new observations come in. For example, a new forecast might move freezing rain into the bus travel window, or a warning could be issued or lifted. Check the county and school date shown at the top before comparing two predictions."],
          ["What does the 2026 archive show?", "It compares documented HoCo calls with the recorded final outcomes. It helps you see where the prediction matched what happened, but it is not a guarantee of future accuracy or a record of every school day."]
        ].map(([question, answer]) => (
          <details key={question} name="prediction-faq" className="group bg-ice px-5">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-ink">
              {question}
              <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-bay group-open:hidden" />
              <Minus aria-hidden="true" className="hidden h-4 w-4 shrink-0 text-bay group-open:block" />
            </summary>
            <p className="pb-5 text-sm leading-6 text-slate-700">{answer}</p>
          </details>
        ))}
      </div>
    </section>
    </main>
  );
}

function ScoreBar({ label, score, note }: { label: string; score: number; note: string }) {
  const fill = score >= 60 ? "bg-red-500" : score >= 35 ? "bg-yellow-500" : "bg-bay";
  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div><p className="text-lg font-black text-ink">{label}</p><p className="mt-0.5 text-sm font-semibold text-slate-600">{note}</p></div>
        <strong className="shrink-0 text-3xl text-ink">{score}<span className="text-sm font-medium text-slate-600"> / 100</span></strong>
      </div>
      <div aria-hidden="true" className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"><div className={`prediction-score-fill h-full rounded-full ${fill}`} style={{ width: `${Math.min(100, Math.max(score, 0))}%` }} /></div>
    </div>
  );
}

function RiskScale({ score }: { score: number }) {
  const position = Math.min(100, Math.max(score, 0));
  return (
    <div className="mt-6">
      <div aria-hidden="true" className="relative h-3 overflow-hidden rounded-full bg-gradient-to-r from-emerald-400 via-yellow-300 to-red-500">
        <span className="absolute top-0 h-full w-1 -translate-x-1/2 bg-white shadow" style={{ left: `${position}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-xs font-semibold text-blue-200"><span>Low</span><span>Medium</span><span>High</span></div>
    </div>
  );
}

const outcomeClasses: Record<string, string> = {
  Closure: "bg-red-100 text-red-800",
  Delay: "bg-yellow-100 text-yellow-900",
  "Early Dismissal": "bg-orange-100 text-orange-900",
  "Normal Operations": "bg-emerald-100 text-emerald-800"
};

function OutcomePill({ label }: { label: string }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${outcomeClasses[label] ?? "bg-slate-100 text-slate-800"}`}>{label}</span>;
}

function MethodStep({ label, title, children }: { label: string; title: string; children: React.ReactNode }) {
  return <article className="bg-white p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-wide text-bay">{label}</p><h3 className="mt-3 text-xl font-bold text-ink">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{children}</p></article>;
}
