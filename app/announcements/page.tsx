import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ANNOUNCEMENTS_ENABLED, SHOW_FULL_ANNOUNCEMENTS } from "@/lib/site-features";
import { NoaaMeetingBrief } from "@/components/DashboardAnnouncement";
import { PageTabs } from "@/components/PageTabs";
import { PageHero } from "@/components/PageHero";

export const metadata: Metadata = {
  title: "Announcements | HoCo Weather Channel",
  description: "David Liu met with NOAA Administrator Dr. Neil Jacobs on December 9 to discuss the future of weather intelligence and communication.",
  alternates: { canonical: "/announcements" }
};

export default function AnnouncementsPage() {
  if (!ANNOUNCEMENTS_ENABLED) notFound();

  return (
    <main id="main-content" tabIndex={-1} className="integrated-page min-h-screen w-full">
      <PageTabs active="announcements" />
      <PageHero title="Announcements" />
      <div className="page-content">
        {SHOW_FULL_ANNOUNCEMENTS ? (
          <FullAnnouncements />
        ) : (
          <article id="noaa-meeting" className="mx-auto max-w-3xl py-8 sm:py-12">
            <NoaaMeetingBrief />
          </article>
        )}
      </div>
    </main>
  );
}

function FullAnnouncements() {
  return (
    <>
      <article id="noaa-meeting" className="grid max-w-5xl gap-3 py-8 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-8 sm:py-10">
        <div className="text-sm font-semibold text-bay">Meeting with NOAA leadership <time dateTime="2026-12-09" className="mt-1 block text-slate-600">December 9, 2026</time></div>
        <div>
          <h2 className="text-2xl font-semibold leading-tight text-ink sm:text-3xl">Presenting next-generation weather intelligence to NOAA&apos;s leadership</h2>
          <p className="mt-4 leading-7 text-slate-700">On December 9, student founder David Liu met with <a href="https://www.noaa.gov/our-people/leadership/dr-neil-jacobs-2025" className="font-semibold text-bay underline underline-offset-4">NOAA Administrator Dr. Neil Jacobs</a>, who also serves as Under Secretary of Commerce for Oceans and Atmosphere, to demonstrate HoCo Weather Channel and discuss the future of weather intelligence and communication.</p>
          <figure className="mt-6">
            <Image
              src="/photography/noaa-meeting-december-2026.jpg"
              alt="David Liu posing with NOAA leadership in front of the U.S. flag and the NOAA seal"
              width={1600}
              height={1200}
              sizes="(min-width: 1024px) 640px, 100vw"
              className="h-auto w-full max-w-2xl rounded-2xl border border-slate-200 object-cover"
            />
            <figcaption className="mt-3 text-sm text-slate-600">David Liu with NOAA leadership, December 9, 2026.</figcaption>
          </figure>
          <p className="mt-6 leading-7 text-slate-700">The conversation covered where forecasting is headed over the next decade, including gains in accuracy and detail, and what it will take to turn that progress into information people can act on. We also discussed the hardest parts of communicating risk: reducing false alarms, avoiding alert fatigue, targeting warnings precisely to the people they affect, and using social science to understand how people notice and respond to alerts.</p>
          <p className="mt-4 leading-7 text-slate-700">HoCo Weather Channel shared its roadmap: a decision layer that translates weather forecasts into the local insights school districts and governments need to make decisions. School travel is our first use case. A regional forecast may call for freezing rain; a district needs to know whether it could arrive before the first buses leave. We connect forecasts, observations, and alerts to local travel windows, explain the evidence and uncertainty, and archive our predictions so we can compare them with recorded school outcomes.</p>
          <p className="mt-4 leading-7 text-slate-700">Next, we will work out what data and evaluation methods would make a school-travel pilot credible, then test whether the briefings help local teams identify the hours of greatest concern and explain the evidence behind their decisions.</p>
          <p className="mt-4 leading-7 text-slate-700">The meeting also led to an invitation to appear on WeatherBrains, a weather podcast that has run for nearly two decades and passed 1,000 episodes.</p>
        </div>
      </article>
      <article className="grid max-w-5xl gap-3 pb-10 pt-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-8 sm:pb-12">
        <div className="text-sm font-semibold text-bay">HCPSS partnership <span className="mt-1 block text-slate-600">In development</span></div>
        <div>
          <h2 className="text-2xl font-semibold leading-tight text-ink sm:text-3xl">Building a countywide severe weather broadcast for schools</h2>
          <p className="mt-4 leading-7 text-slate-700">HoCo Weather Channel is working with the Howard County Public School System to develop a countywide broadcast that pairs local weather information with the reasoning behind school operations decisions. The goal is for families to hear what was decided and why.</p>
          <p className="mt-4 leading-7 text-slate-700">A forecast can tell you when freezing rain may start. A school weather broadcast should also explain whether that timing overlaps with bus routes, what is still uncertain, and where families can find the official decision.</p>
          <Link href="/partnerships" className="mt-4 inline-flex min-h-11 items-center font-semibold text-bay underline underline-offset-4">Explore the HCPSS partnership</Link>
        </div>
      </article>
    </>
  );
}
