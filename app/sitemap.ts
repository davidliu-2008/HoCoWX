import type { MetadataRoute } from "next";
import { ANNOUNCEMENTS_ENABLED } from "@/lib/site-features";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://hocoweatherchannel.org";
  const paths = [
    "/",
    "/about",
    "/commute",
    "/predictions",
    "/maryland-status",
    "/interview",
    "/weather-literacy",
    "/student-polls",
    "/partnerships",
    ...(ANNOUNCEMENTS_ENABLED ? ["/announcements"] : []),
    "/accessibility"
  ];

  return paths.map((path) => ({
    url: `${baseUrl}${path}`
  }));
}
