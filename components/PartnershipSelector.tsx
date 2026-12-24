import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

type Partnership = {
  id: string;
  category: string;
  name: string;
  shortName: string;
  description: string;
  logo: string;
  logoAlt: string;
  logoClass: string;
  url: string;
  stat: { heading?: string; value: string; label: string };
  focus: string;
  partnership: string;
};

type FeaturedPartnership = Partnership & { summary: string; homepageLogoClass: string };

const featuredPartnerships: FeaturedPartnership[] = [
  {
    id: "hcpss",
    category: "School system",
    name: "Howard County Public School System",
    shortName: "HCPSS",
    summary: "Built into the districtwide Canvas platform and integrated into the HCPSS website.",
    description: "HoCo Weather Channel is used and broadcast by HCPSS, and together we are making weather-related school operations more transparent.",
    logo: "/partners/hcpss-logo-cropped.png",
    logoAlt: "Howard County Public School System",
    logoClass: "max-h-20 w-auto max-w-full object-contain object-center",
    homepageLogoClass: "max-h-16 max-w-[12rem]",
    url: "https://www.hcpss.org/",
    stat: { value: "80,000", label: "students, staff, and parents" },
    focus: "Transparent school operations",
    partnership: "Built into districtwide Canvas, the district website, and social media"
  },
  {
    id: "capital-weather",
    category: "Weather company",
    name: "Capital Weather",
    shortName: "Capital Weather",
    summary: "Detailed forecasts translated into clear school and community impacts.",
    description: "Translating detailed forecasts into school impacts and expanding severe-weather communication across both audiences.",
    logo: "/partners/capital-weather-logo.png",
    logoAlt: "Capital Weather",
    logoClass: "max-h-28 w-auto max-w-full object-contain object-center",
    homepageLogoClass: "max-h-20 max-w-[12rem]",
    url: "https://www.capitalweather.com/",
    stat: { value: "Mid-Atlantic", label: "audience, centered on the Washington, D.C. region" },
    focus: "Severe-weather communication",
    partnership: "Turning forecast detail into school-impact guidance"
  },
  {
    id: "visual-crossing",
    category: "Weather data provider",
    name: "Visual Crossing Weather",
    shortName: "Visual Crossing",
    summary: "Professional weather data for research, analysis, and model development.",
    description: "Providing historical, current, and forecast data for research, model development, validation, and weather-risk analysis.",
    logo: "/attribution/visual-crossing-weather.png",
    logoAlt: "Powered by Visual Crossing Weather",
    logoClass: "max-h-20 w-auto max-w-full object-contain object-center",
    homepageLogoClass: "max-h-16 max-w-[12rem]",
    url: "https://www.visualcrossing.com/",
    stat: { value: "100,000+", label: "weather stations behind its data, plus satellites and radar" },
    focus: "Historical, current, and forecast weather data",
    partnership: "Data for forecast research and model validation"
  }
];

const partnerships: Partnership[] = [
  ...featuredPartnerships,
  {
    id: "critical",
    category: "Venture capital firm",
    name: "Critical Venture Partners",
    shortName: "Critical",
    description: "Critical Venture Partners supports young founders. A co-founder of the firm offered to mentor David Liu as he develops HoCo Weather Channel for students and families.",
    logo: "/partners/critical-logo.svg",
    logoAlt: "Critical Venture Partners",
    logoClass: "w-48 max-w-full object-contain",
    url: "https://www.critical.vc/",
    stat: { heading: "Support", value: "Mentorship", label: "for a student founder" },
    focus: "Weather communication for schools",
    partnership: "Guidance from a Critical co-founder"
  }
];

const eyebrow = "text-xs font-bold uppercase tracking-[0.08em]";

export function PartnershipSelector({ homepage = false }: { homepage?: boolean }) {
  if (homepage) {
    return (
      <div>
        <ul className="mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
          {featuredPartnerships.map((partner) => (
            <li key={partner.id}>
              <Link href={`/partnerships#${partner.id}`} className="group flex h-full flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 text-center transition hover:border-blue-200 hover:bg-ice">
                <div className="flex h-20 w-full items-center justify-center">
                  <img src={partner.logo} alt={partner.logoAlt} className={`${partner.homepageLogoClass} object-contain mix-blend-multiply grayscale-[35%] transition group-hover:grayscale-0`} />
                </div>
                <p className={`mt-5 text-bay ${eyebrow}`}>{partner.category}</p>
                <h3 className="mt-1 text-lg font-bold text-ink md:min-h-[3.5rem]">{partner.name}</h3>
                <p className="mt-3 text-2xl font-extrabold tracking-tight text-bay">{partner.stat.value}</p>
                <p className="mt-0.5 text-xs leading-5 text-slate-600">{partner.stat.label}</p>
                <p className="mt-3 text-sm leading-6 text-slate-600">{partner.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
        <div className="pt-8 text-center">
          <Link href="/partnerships" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-ink">
            Explore all partnerships <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content space-y-5 py-8 sm:py-10">
      {partnerships.map((partner) => <PartnershipRow key={partner.id} partner={partner} />)}
      <div className="mx-auto flex w-full max-w-[calc(100vw-2.5rem)] flex-col gap-4 rounded-2xl bg-navy p-6 text-white sm:max-w-[calc(100vw-4rem)] sm:flex-row sm:items-center sm:justify-between sm:p-8 lg:max-w-[min(1500px,calc(100vw-6rem))]">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Interested in partnering with us?</h2>
          <p className="mt-1 text-blue-100">We work with school systems, weather organizations, data providers, and mentors.</p>
        </div>
        <a href="mailto:howardcountyweather@gmail.com" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-md bg-white px-5 py-3 font-bold text-navy transition hover:bg-blue-50">
          Get in touch
        </a>
      </div>
    </div>
  );
}

function PartnershipRow({ partner }: { partner: Partnership }) {
  return (
    <article id={partner.id} className="mx-auto grid w-full max-w-[calc(100vw-2.5rem)] scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white sm:max-w-[calc(100vw-4rem)] min-[900px]:grid-cols-[19rem_minmax(0,1fr)] lg:max-w-[min(1500px,calc(100vw-6rem))]">
      <div className="flex min-w-0 flex-col items-center justify-center gap-6 bg-[#d7ebff] p-6 text-center xl:p-8">
        <div>
          <p className={`text-bay ${eyebrow}`}>{partner.category}</p>
          <h2 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-ink">{partner.name}</h2>
        </div>
        <div className="flex h-28 items-center justify-center">
          <img src={partner.logo} alt={partner.logoAlt} className={`${partner.logoClass} mix-blend-multiply`} />
        </div>
      </div>

      <div className="flex min-w-0 flex-col p-6 xl:p-8">
        <p className="max-w-3xl text-lg leading-8 text-slate-700">{partner.description}</p>
        <dl className="mt-6 grid gap-6 border-t border-slate-200 pt-6 sm:grid-cols-3 sm:gap-8">
          <div>
            <dt className={`text-slate-600 ${eyebrow}`}>{partner.stat.heading ?? "By the numbers"}</dt>
            <dd className={`mt-2 font-extrabold leading-none text-bay ${partner.stat.heading ? "text-xl xl:text-2xl" : "text-3xl tracking-tight"}`}>{partner.stat.value}</dd>
            <dd className="mt-1.5 text-sm leading-5 text-slate-600">{partner.stat.label}</dd>
          </div>
          <div>
            <dt className={`text-slate-600 ${eyebrow}`}>Focus</dt>
            <dd className="mt-2 font-semibold leading-snug text-ink">{partner.focus}</dd>
          </div>
          <div>
            <dt className={`text-slate-600 ${eyebrow}`}>Partnership</dt>
            <dd className="mt-2 font-semibold leading-snug text-ink">{partner.partnership}</dd>
          </div>
        </dl>
        <a href={partner.url} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-1.5 self-start text-sm font-bold text-bay underline-offset-4 hover:underline">
          Visit {partner.shortName}
          <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
    </article>
  );
}
