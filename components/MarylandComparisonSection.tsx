"use client";

import { ExternalLink, MapPinned } from "lucide-react";
import { useState } from "react";
import type { MarylandOperationStatus } from "@/lib/maryland-operations";

type LoadState<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function statusBadgeClass(statusKind: MarylandOperationStatus["statusKind"]) {
  switch (statusKind) {
    case "normal":
      return "bg-emerald-100 text-emerald-800 ring-emerald-200";
    case "delay":
      return "bg-yellow-100 text-yellow-900 ring-yellow-200";
    case "closed":
      return "bg-red-100 text-red-800 ring-red-200";
    case "virtual":
      return "bg-blue-100 text-blue-800 ring-blue-200";
    default:
      return "bg-slate-100 text-slate-700 ring-slate-200";
  }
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

export function MarylandComparisonSection({
  comparison
}: {
  comparison: LoadState<MarylandOperationStatus[]>;
}) {
  const [changesOnly, setChangesOnly] = useState(false);
  // Anything other than normal operations sorts to the top so changes are seen first.
  const rank = { closed: 0, delay: 1, virtual: 2, unknown: 3, normal: 4 } as const;
  const rows = comparison.ok ? comparison.data.filter(({ statusKind }) =>
    !changesOnly || statusKind === "closed" || statusKind === "delay" || statusKind === "virtual"
  ).map((item, index) => ({ item, index })).sort((x, y) =>
    rank[x.item.statusKind] - rank[y.item.statusKind] || x.index - y.index
  ).map(({ item }) => item) : [];
  return (
    <section className="mt-6 overflow-hidden bg-white page-content py-6 md:py-7">
      <div className="mb-5">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-ink">
            <MapPinned className="h-5 w-5 text-bay" />
            Current district operations
          </h2>
        </div>
      </div>

      {comparison.ok ? (
        <>
          <label className="mb-4 flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={changesOnly} onChange={(event) => setChangesOnly(event.target.checked)} className="h-4 w-4 accent-blue-700" />
            Show announced changes only
          </label>
          <p role="status" className="mb-3 text-sm text-slate-600">{rows.length ? `${rows.length} districts shown` : changesOnly ? "No announced changes in the available reports." : "No district reports available."}</p>
          <div className="grid gap-3 md:hidden">
            {rows.map((item) => (
              <article key={item.county} className={`rounded-lg p-4 ${item.county === "Howard County" ? "bg-blue-50 ring-1 ring-blue-200" : "bg-ice"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-black text-ink">{item.county}</h3>
                    <p className="mt-1 text-xs leading-5 text-slate-500">{item.district}</p>
                  </div>
                  <span className={`inline-flex max-w-[50%] rounded-md px-2.5 py-1 text-xs font-bold ring-1 ${statusBadgeClass(item.statusKind)}`}>{item.status}</span>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-blue-100 pt-3 text-xs text-slate-500">
                  <span>Updated {compactTime(item.lastUpdated ?? item.checkedAt)}</span>
                  <a href={item.statusUrl} className="inline-flex items-center gap-1 font-bold text-bay">Official source <ExternalLink className="h-3.5 w-3.5" /></a>
                </div>
              </article>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr className="text-slate-500">
                <th className="border-b border-blue-100 px-3 py-3 font-semibold">County</th>
                <th className="border-b border-blue-100 px-3 py-3 font-semibold">School District</th>
                <th className="border-b border-blue-100 px-3 py-3 font-semibold">Status</th>
                <th className="border-b border-blue-100 px-3 py-3 font-semibold">Last Updated</th>
                <th className="border-b border-blue-100 px-3 py-3 font-semibold">Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.county} className="align-top odd:bg-ice/60">
                  <td className="border-b border-blue-50 px-3 py-3 font-semibold text-ink">
                    {item.county}
                    {item.county === "Howard County" ? (
                      <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-bay">
                        HCPSS
                      </span>
                    ) : null}
                  </td>
                  <td className="border-b border-blue-50 px-3 py-3 text-slate-700">
                    {item.district}
                  </td>
                  <td className="border-b border-blue-50 px-3 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${statusBadgeClass(item.statusKind)}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="border-b border-blue-50 px-3 py-3 text-slate-600">
                    {compactTime(item.lastUpdated ?? item.checkedAt)}
                  </td>
                  <td className="border-b border-blue-50 px-3 py-3">
                    <a
                      href={item.statusUrl}
                      className="inline-flex items-center gap-1 font-semibold text-bay hover:underline"
                    >
                      Source
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Maryland comparison data could not be loaded. {comparison.error}
        </p>
      )}
    </section>
  );
}
