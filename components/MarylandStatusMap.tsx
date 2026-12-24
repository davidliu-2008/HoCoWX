"use client";

import { useState } from "react";
import boundaries from "@/lib/maryland-county-paths.json";
import type { MarylandOperationStatus, OperationStatusKind } from "@/lib/maryland-operations";

const legend: Record<OperationStatusKind, { label: string; fill: string }> = {
  normal: { label: "Normal operations", fill: "#22c55e" },
  delay: { label: "Delay", fill: "#facc15" },
  closed: { label: "Closed", fill: "#f43f5e" },
  virtual: { label: "Virtual / modified", fill: "#3b82f6" },
  unknown: { label: "Status unavailable", fill: "#94a3b8" }
};

const checkedTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York"
});

export function MarylandStatusMap({ reports }: { reports: MarylandOperationStatus[] }) {
  const [selected, setSelected] = useState("Howard County");
  const [hovered, setHovered] = useState<string | null>(null);
  const [selectionVersion, setSelectionVersion] = useState(0);
  const byCounty = new Map(reports.map((report) => [report.county, report]));
  const report = byCounty.get(selected);
  const status = report?.statusKind ?? "unknown";
  const raised = [selected, ...(hovered && hovered !== selected ? [hovered] : [])];

  const counts = reports.reduce<Record<string, number>>((all, item) => ({ ...all, [item.statusKind]: (all[item.statusKind] ?? 0) + 1 }), {});
  const changes = reports.filter(({ statusKind }) => statusKind === "closed" || statusKind === "delay" || statusKind === "virtual");
  const allNormal = reports.length > 0 && counts.normal === reports.length;
  const shownName = hovered ?? selected;

  function selectCounty(name: string) {
    setSelected(name);
    setSelectionVersion((version) => version + 1);
  }

  return (
    <section aria-labelledby="maryland-map-heading" className="bg-white page-content py-8">
      <div className="mx-auto max-w-[1440px]">
        <h2 id="maryland-map-heading" className="text-2xl font-bold text-ink">Maryland district status map</h2>
        <p className="mt-2 text-sm text-slate-600">Normal Operations is the default when no district-wide change is detected. Check your district’s official source for confirmation.</p>
        {reports.length > 0 && (
          <div role="status" className={`mt-4 rounded-lg border px-4 py-3 ${allNormal ? "border-emerald-200 bg-emerald-50" : changes.length ? "border-yellow-300 bg-yellow-50" : "border-slate-200 bg-slate-50"}`}>
            <p className="font-bold text-ink">
              {allNormal ? `All ${reports.length} districts report normal operations.` : changes.length ? `${changes.length} ${changes.length === 1 ? "district has" : "districts have"} announced changes.` : `${counts.normal ?? 0} of ${reports.length} districts report normal operations.`}
            </p>
            {changes.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {changes.map(({ county, status, statusKind }) => (
                  <li key={county}><button type="button" onClick={() => selectCounty(county)} className="min-h-9 rounded-full bg-white px-3 text-sm font-semibold text-ink ring-1 ring-slate-300">
                    <span aria-hidden="true" className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: legend[statusKind].fill }} />{county}: {status}
                  </button></li>
                ))}
              </ul>
            )}
            {(counts.unknown ?? 0) > 0 && <p className="mt-1 text-sm text-slate-700">{counts.unknown} {counts.unknown === 1 ? "district's" : "districts'"} status could not be checked.</p>}
          </div>
        )}
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.36fr)] lg:items-start">
          <div className="min-w-0 max-lg:order-2">
            <div className="relative">
            <p aria-hidden="true" className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-white/90 px-3 py-1 text-sm font-bold text-ink shadow-sm">{shownName}</p>
            <svg aria-hidden="true" viewBox={boundaries.viewBox} className="block h-auto w-full rounded-lg bg-ice">
              {boundaries.counties.map(({ name, path }) => {
                const item = byCounty.get(name);
                return (
                  <path key={name} d={path} fill={legend[item?.statusKind ?? "unknown"].fill} fillRule="evenodd" stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" onClick={() => selectCounty(name)} onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(name); }} onPointerLeave={() => setHovered(null)} className="cursor-pointer">
                    <title>{name}: {item?.statusKind === "unknown" ? legend.unknown.label : item?.status ?? legend.unknown.label}</title>
                  </path>
                );
              })}
              {raised.map((name) => (
                <path key={name === selected ? `${name}-${selectionVersion}` : name} d={boundaries.counties.find((county) => county.name === name)?.path} fill={legend[byCounty.get(name)?.statusKind ?? "unknown"].fill} fillRule="evenodd" stroke={name === selected ? "#10213f" : "#fff"} strokeWidth={name === selected ? 2.5 : 1.6} strokeLinejoin="round" className={`maryland-map-lift pointer-events-none ${name === selected ? "maryland-map-selection" : "maryland-map-hover"}`} />
              ))}
            </svg>
            </div>
            <ul aria-label="Map legend" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
              {Object.values(legend).map(({ label, fill }) => <li key={label} className="flex items-center gap-2"><span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ backgroundColor: fill }} />{label}</li>)}
            </ul>
            <a href="https://github.com/topojson/us-atlas#file-reference" className="mt-3 inline-block text-xs text-slate-600 underline underline-offset-2">Map boundaries: U.S. Census Bureau via U.S. Atlas</a>
          </div>
          <div className="max-lg:order-1 lg:border-l lg:border-slate-200 lg:pl-6">
            <label className="block text-sm font-semibold text-ink">
              Select a county or city
              <select value={selected} onChange={(event) => selectCounty(event.target.value)} className="mt-2 min-h-11 w-full rounded-md border border-blue-200 bg-white px-3 text-sm text-ink">
                {boundaries.counties.map(({ name }) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
            <div role="status" className="mt-4">
              <div key={selected} className="county-data-in rounded-xl border border-slate-200 bg-ice p-5">
                <h3 className="text-xl font-bold text-ink">{selected}</h3>
                <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-ink ring-1 ring-slate-200">
                  <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ backgroundColor: legend[status].fill }} />
                  {status === "unknown" ? legend.unknown.label : report?.status}
                </p>
                {report?.district && <p className="mt-3 text-sm text-slate-700">{report.district}</p>}
                {report?.checkedAt && <p className="mt-1 text-xs text-slate-600">Checked {checkedTime.format(new Date(report.checkedAt))} ET</p>}
                {report && <a href={report.statusUrl} className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-bay px-4 text-sm font-bold text-white">View official district source</a>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
