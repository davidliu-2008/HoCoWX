"use client";

import { ChevronDown, MapPin } from "lucide-react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

const STORAGE_KEY = "hocowx-county";

type CountyOption = {
  slug: string;
  county: string;
};

export function CountyPreference({ counties, selected, explicitCounty, variant = "default" }: { counties: CountyOption[]; selected: string; explicitCounty: boolean; variant?: "default" | "hero" }) {
  const router = useRouter();

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!explicitCounty && saved && saved !== selected && counties.some((county) => county.slug === saved)) {
      router.replace(`/?county=${encodeURIComponent(saved)}`);
    }
  }, [counties, explicitCounty, router, selected]);

  function updateCounty(slug: string) {
    localStorage.setItem(STORAGE_KEY, slug);
    router.push(`/?county=${encodeURIComponent(slug)}`);
  }

  if (variant === "hero") {
    return (
      <label className="relative inline-flex items-center gap-1.5 rounded-full bg-white/10 py-1.5 pl-3 pr-2 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/20 focus-within:ring-2 focus-within:ring-white">
        <MapPin aria-hidden="true" className="h-4 w-4 text-blue-200" />
        <span className="sr-only">Choose a Maryland county</span>
        <select value={selected} onChange={(event) => updateCounty(event.target.value)} className="cursor-pointer appearance-none bg-transparent pr-5 font-semibold text-white outline-none">
          {counties.map((county) => <option key={county.slug} value={county.slug} className="text-ink">{county.county}</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 h-4 w-4 text-blue-200" />
      </label>
    );
  }

  return (
    <section className="flex flex-col gap-3 bg-white py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-bay"><MapPin className="h-5 w-5" /></span>
        <div>
          <p className="text-sm font-bold text-ink">Your Maryland county</p>
        </div>
      </div>
      <label className="sm:min-w-72">
        <span className="sr-only">Choose a Maryland county</span>
        <select value={selected} onChange={(event) => updateCounty(event.target.value)} className="min-h-12 w-full rounded-md border border-blue-200 bg-white px-4 text-sm font-bold text-ink outline-none focus:border-bay focus:ring-2 focus:ring-blue-100">
          {counties.map((county) => <option key={county.slug} value={county.slug}>{county.county}</option>)}
        </select>
      </label>
    </section>
  );
}
