import type { Metadata } from "next";
import { CommutePlanner } from "@/components/CommutePlanner";
import { PageTabs } from "@/components/PageTabs";
import { PageHero } from "@/components/PageHero";
import { marylandDistricts } from "@/lib/maryland-districts";

export const metadata: Metadata = {
  title: "School Commute Planner | HoCo Weather Channel",
  description: "A personalized morning and afternoon school commute weather outlook for every Maryland public school district."
};

export default async function CommutePage({ searchParams }: { searchParams: Promise<{ county?: string }> }) {
  const requestedCounty = (await searchParams).county;
  const initialCounty = marylandDistricts.find((district) => district.slug === requestedCounty)?.slug;
  const routeWeatherEnabled = Boolean(process.env.OSRM_BASE_URL || process.env.ORS_API_KEY) || process.env.NODE_ENV === "development";
  return (
    <main id="main-content" tabIndex={-1} className="integrated-page min-h-screen w-full pb-8">
      <PageTabs active="commute" routeCounty={initialCounty} />
      <PageHero title="Your school commute" description={routeWeatherEnabled ? "Check weather along your drive or see the morning and afternoon outlook for your county." : "See the morning and afternoon school travel outlook for your county."} />
      <section className="page-content page-section">
        <CommutePlanner districts={marylandDistricts} initialCounty={initialCounty} routeWeatherEnabled={routeWeatherEnabled} />
      </section>
    </main>
  );
}
