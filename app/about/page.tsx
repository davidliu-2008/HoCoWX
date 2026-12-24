import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { PageTabs } from "@/components/PageTabs";
import { PageHero } from "@/components/PageHero";
import { AnimatedStat } from "@/components/AnimatedStat";
import { SHOW_DECISION_LAYER } from "@/lib/site-features";

export const metadata: Metadata = {
  title: "About | HoCo Weather Channel",
  description: "Meet the student team behind HoCo Weather Channel and learn about its mission, history, and community impact."
};

const openRoles = [
  {
    title: "Student Forecasters",
    description: "Review official weather data and help prepare clear local forecasts.",
  },
  {
    title: "School Correspondents",
    description: "Share verified conditions and weather impacts from schools across the county.",
  },
  {
    title: "Photo and Video Contributors",
    description: "Document local weather and help tell visual stories safely and responsibly.",
  },
  {
    title: "Weather Literacy Contributors",
    description: "Turn trusted sources into guides that help other students understand the forecast.",
  }
];

function ReadingParagraph({ children, className }: { children: string; className?: string }) {
  const words = children.trim().split(/\s+/);
  return (
    <p className={className}>
      {words.map((word, index) => {
        const start = 24 + 42 * index / words.length;
        return <span key={index}><span className="mission-reading-word" style={{ "--word-start": `${start}%`, "--word-end": `${start + 1}%` } as CSSProperties}>{word}</span>{index < words.length - 1 ? " " : ""}</span>;
      })}
    </p>
  );
}

export default function AboutPage() {
  return (
    <main id="main-content" tabIndex={-1} className="integrated-page min-h-screen w-full pb-8">
      <PageTabs active="about" />

      <PageHero title="Weather insights built for students.">
        <div className="mx-auto mt-6 max-w-5xl">
          <h2 className="text-sm font-bold uppercase text-blue-200">Our audience</h2>
          <div className="audience-stats mt-5 grid gap-5 sm:grid-cols-3 sm:gap-6">
            <div className="min-w-0">
              <AnimatedStat target={80000} className="text-white" />
              <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-blue-100">Students, staff, and parents served through the HCPSS community.</p>
            </div>
            <div className="min-w-0">
              <AnimatedStat target={700000} className="text-white" />
              <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-blue-100">People impacted nationwide</p>
            </div>
            <div className="min-w-0">
              <AnimatedStat target={2.3} suffix="M+" decimals={1} className="text-white" />
              <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-blue-100">Views across weather updates, forecasts, and educational content.</p>
            </div>
          </div>
        </div>
      </PageHero>

      <section aria-labelledby="founding-title" className="page-band bg-white text-ink">
        <h2 id="founding-title" className="text-3xl font-medium sm:text-4xl">How it started</h2>
        <div className="mt-6 grid gap-8 rounded-lg bg-slate-50 px-5 py-7 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-14">
        <div className="flex flex-col justify-center rounded-xl bg-navy p-8 text-white">
          <p className="text-7xl font-black leading-none sm:text-8xl">12×</p>
          <p className="mt-4 text-xl font-semibold leading-8 text-blue-100">
            A 30-ton school bus can take 12 times as long to stop on ice or snow.
          </p>
        </div>
        <div className="space-y-5 text-lg leading-8 text-slate-700">
          <p>
            Weather information has long been technical and delivered through a top-down system led by experts. {" "}
            <a href="https://repository.library.noaa.gov/view/noaa/67719" target="_blank" rel="noreferrer" className="font-semibold text-bay underline underline-offset-4">
              Older audiences still tend to rely on television, while younger audiences increasingly turn to websites, apps, social media, family, and friends for forecasts
            </a>
            . Students still feel the consequences of weather every day through bus rides, school schedules, outdoor activities, and decisions that affect their families.
          </p>
          <p>
            David Liu built HoCo Weather Channel and launched it in November 2025 after Maryland school districts remained open despite icy roads that sent school buses sliding. It brings complex meteorological information to younger audiences through clear local forecasts, school operation predictions, and weather literacy resources built around the decisions students experience.
          </p>
          <p>
            In December 2026, he presented the platform to NOAA Administrator Dr. Neil Jacobs and discussed the future of weather intelligence and communication.{" "}
            <Link href="/announcements#noaa-meeting" className="font-semibold text-bay underline underline-offset-4">Read about the meeting</Link>.
          </p>
        </div>
        </div>
      </section>

      {SHOW_DECISION_LAYER && (
        <section aria-labelledby="mission-title" className="page-band bg-slate-50">
          <h2 id="mission-title" className="mx-auto max-w-4xl text-balance text-3xl font-medium leading-tight text-ink sm:text-4xl">Building the decision layer for weather</h2>
          <div className="mission-reading mx-auto mt-6 max-w-4xl space-y-6 text-xl leading-relaxed text-slate-700 sm:mt-8 sm:text-3xl sm:leading-snug">
            <ReadingParagraph>We started HoCo Weather Channel after school buses slid on icy Maryland roads. Families could look up the forecast and check whether school was open, but neither told them what their own ride to school might look like.</ReadingParagraph>
            <ReadingParagraph>A forecast can tell you that freezing rain is expected at 6 AM. A parent still has to work out whether it could affect the roads they take at 6:30. A transportation director has to answer that question for dozens of routes before the first bus leaves. The bottleneck is turning the forecast into an answer for the trip you actually have to make.</ReadingParagraph>
            <ReadingParagraph className="font-semibold text-ink">Weather models forecast the atmosphere. We&apos;re building the layer that forecasts its impact on people.</ReadingParagraph>
            <ReadingParagraph>We started with school mornings in Howard County. HoCo shows families our weather-based prediction alongside the district&apos;s official status, explains what went into our call, and keeps a record of past predictions. Our commute planner checks the forecast along a drive at the times you&apos;re expected to reach each stretch, so you don&apos;t have to piece together a forecast and a map yourself.</ReadingParagraph>
            <ReadingParagraph>The next question is whether we can predict where ice is likely to form before anyone reaches it. We want to start with bridges and trouble spots on Howard County school routes and compare our predictions with what we observe on the road. Schools are where we can test this first. The larger goal is to make weather forecasts useful to anyone who has to decide when to leave, where to send a crew, or how to prepare for a storm.</ReadingParagraph>
          </div>
        </section>
      )}

      <section className="bg-blue-50/60 page-band">
        <h2 className="text-3xl font-medium text-ink sm:text-4xl">Meet the team</h2>

        <div className="mt-7 grid gap-4 md:grid-cols-3">
          <article className="rounded-lg bg-white p-6">
            <p className="mb-3 text-sm font-bold uppercase tracking-wide text-bay">Founder</p>
            <div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-navy text-base font-bold text-white">DL</span><div><h3 className="text-2xl font-black leading-tight text-ink">David Liu</h3>
            <p className="text-sm font-bold text-bay">Class of 2027</p></div></div>
            <p className="mt-3 text-sm leading-6 text-slate-600">Leads forecasting, school operation predictions, weather literacy, partnerships, and the overall direction of HoCo Weather Channel.</p>
          </article>
          <article className="rounded-lg bg-white p-6">
            <p className="mb-3 text-sm font-bold uppercase tracking-wide text-bay">Co-founder</p>
            <div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-navy text-base font-bold text-white">ZK</span><div><h3 className="text-2xl font-black leading-tight text-ink">Zia Kapadia</h3>
            <p className="text-sm font-bold text-bay">Class of 2030</p></div></div>
            <p className="mt-3 text-sm leading-6 text-slate-600">Supports the continued development of the channel and its student-centered weather communication work.</p>
          </article>
          <article className="rounded-lg bg-white p-6">
            <p className="mb-3 text-sm font-bold uppercase tracking-wide text-bay">Photographer</p>
            <div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-navy text-base font-bold text-white">RH</span><div><h3 className="text-2xl font-black leading-tight text-ink">Ricky He</h3>
            <p className="text-sm font-bold text-bay">Class of 2029</p></div></div>
            <p className="mt-3 text-sm leading-6 text-slate-600">Documents local weather and seasonal conditions through photography used across HoCo Weather Channel.</p>
          </article>
        </div>

      </section>

      <section aria-labelledby="winter-expansion" className="page-band relative isolate overflow-hidden bg-navy">
        <img
          src="/photography/winter-wildlife-squirrel.jpg"
          alt=""
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
          loading="lazy"
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-navy/75" />
        <div className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-center lg:gap-10">
          <div>
            <h2 id="winter-expansion" className="text-3xl font-medium text-white sm:text-4xl">Expanding this winter</h2>
            <p className="mt-4 max-w-xl text-lg leading-8 text-white">The next phase will create more ways for students to contribute to local weather reporting and education.</p>
            <a href="mailto:howardcountyweather@gmail.com" className="mt-6 inline-block font-bold text-white underline underline-offset-4 hover:text-blue-100">
              Ask about joining the team
            </a>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {openRoles.map((role) => (
              <article key={role.title} className="rounded-lg bg-ice p-5">
                <h3 className="text-lg font-bold text-ink">{role.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{role.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4 bg-blue-50 page-band sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div>
            <h2 className="text-2xl font-black text-ink">Serving Maryland&apos;s school community</h2>
            <p className="mt-1 text-sm text-slate-600">Explore the partnerships helping this student-led work reach more people.</p>
          </div>
        </div>
        <Link href="/partnerships" className="inline-block font-bold text-bay hover:underline">View partnerships</Link>
      </section>
    </main>
  );
}
