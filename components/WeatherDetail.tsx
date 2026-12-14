import { Info } from "lucide-react";
import type { ReactNode } from "react";

export function WeatherDetail({ children, detail }: { children: ReactNode; detail: string | null }) {
  if (!detail) return <>{children}</>;
  return (
    <details className="group">
      <summary title={detail} className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
        <span>{children}</span>
        <Info aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-75 group-open:opacity-100" />
      </summary>
      <p className="mt-1 text-sm font-normal leading-5">{detail}</p>
    </details>
  );
}
