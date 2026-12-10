"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export function CityPageview() {
  const pathname = usePathname();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || previous.current === pathname) return;
    previous.current = pathname;
    if (navigator.doNotTrack === "1") return;
    void fetch("/api/city-pageview", { method: "POST", keepalive: true }).catch(() => {});
  }, [pathname]);

  return null;
}
