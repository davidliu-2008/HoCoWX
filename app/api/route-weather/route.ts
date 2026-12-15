import { NextResponse } from "next/server";
import { cumulativeDriveTimes, mostRelevantRouteSample, routeWeatherImpact } from "@/lib/route-weather-impact";

type Point = [number, number];
type Hour = { startTime: string; endTime: string; shortForecast: string };
type Route = { geometry: { coordinates: Point[] }; duration: number; distance: number; legs?: { annotation?: { duration?: number[] } }[] };

function isPoint(value: unknown): value is Point {
  return Array.isArray(value) && value.length === 2 &&
    value.every((part) => typeof part === "number" && Number.isFinite(part)) &&
    value[0] >= -80 && value[0] <= -74 && value[1] >= 37 && value[1] <= 41;
}

async function forecastAt([lon, lat]: Point, time: number) {
  try {
    const options = {
      headers: { "User-Agent": process.env.NWS_USER_AGENT ?? "HoCo Weather Channel; howardcountyweather@gmail.com" },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(6500)
    };
    const point = await fetch(`https://api.weather.gov/points/${lat.toFixed(3)},${lon.toFixed(3)}`, options);
    if (!point.ok) return null;
    const grid = (await point.json()).properties?.forecastHourly;
    if (typeof grid !== "string" || !grid.startsWith("https://api.weather.gov/gridpoints/")) return null;
    const hourly = await fetch(grid, options);
    if (!hourly.ok) return null;
    const hours: Hour[] = (await hourly.json()).properties?.periods ?? [];
    return hours.find((hour) => Date.parse(hour.startTime) <= time && time < Date.parse(hour.endTime))?.shortForecast ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const departure = Date.parse(typeof input?.departure === "string" ? input.departure : "");
  const now = Date.now();
  const { start, end } = (input ?? {}) as { start?: unknown; end?: unknown };
  if (!isPoint(start) || !isPoint(end) || !Number.isFinite(departure) ||
      departure < now - 300_000 || departure > now + 6 * 86_400_000) {
    return NextResponse.json({ error: "Choose two points in the Maryland area and a departure within the next six days." }, { status: 400 });
  }

  const router = process.env.OSRM_BASE_URL || (process.env.NODE_ENV === "development" ? "https://router.project-osrm.org" : "");
  const hostedKey = process.env.ORS_API_KEY;
  if (!router && !hostedKey) return NextResponse.json({ error: "Driving routes are not available yet. You can still use the county commute forecast below." }, { status: 503 });
  try {
    const coordinates = [start, end].map((point) => point.map((part) => part.toFixed(5)).join(",")).join(";");
    const options = { cache: "no-store" as const, signal: AbortSignal.timeout(8000) };
    const useHosted = Boolean(hostedKey && !process.env.OSRM_BASE_URL);
    const response = useHosted
      ? await fetch("https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson", {
          ...options,
          method: "POST",
          headers: { Authorization: hostedKey!, "Content-Type": "application/json" },
          body: JSON.stringify({ coordinates: [start, end], instructions: false })
        })
      : await fetch(`${router.replace(/\/$/, "")}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&annotations=duration&generate_hints=false`, options);
    if (response.status === 429) return NextResponse.json({ error: "Route checking is busy. Try again later or use the county outlook below." }, { status: 503 });
    if (!response.ok) throw new Error("Route unavailable");
    const payload = await response.json();
    const hostedRoute = useHosted ? payload.features?.[0] : undefined;
    const route: Route | undefined = useHosted
      ? hostedRoute && { geometry: hostedRoute.geometry, duration: hostedRoute.properties?.summary?.duration, distance: hostedRoute.properties?.summary?.distance }
      : payload.routes?.[0];
    const path = route?.geometry.coordinates;
    if (!route || !path || path.length < 2 || !Number.isFinite(route.duration) || !Number.isFinite(route.distance)) throw new Error("Route unavailable");
    const cumulative = [0];
    for (let i = 1; i < path.length; i++) {
      cumulative.push(cumulative[i - 1] + Math.hypot((path[i][0] - path[i - 1][0]) * 0.77, path[i][1] - path[i - 1][1]));
    }
    const length = cumulative[cumulative.length - 1];
    if (!length) throw new Error("Route unavailable");
    const driveTimes = cumulativeDriveTimes(path.length - 1, route.legs?.[0]?.annotation?.duration);
    const count = Math.min(5, Math.max(1, Math.ceil(route.distance / 4500)));
    const edges = [0];
    for (let i = 1; i < count; i++) {
      const index = cumulative.findIndex((distance) => distance >= length * i / count);
      if (index > edges[edges.length - 1] && index < path.length - 1) edges.push(index);
    }
    edges.push(path.length - 1);
    const segments = await Promise.all(edges.slice(0, -1).map(async (start, i) => {
      const end = edges[i + 1];
      const samples = await Promise.all([0.25, 0.75].map(async (offset) => {
        const position = cumulative[start] + (cumulative[end] - cumulative[start]) * offset;
        const index = cumulative.findIndex((distance) => distance >= position);
        const fraction = (position - cumulative[index - 1]) / (cumulative[index] - cumulative[index - 1]);
        const point: Point = [0, 1].map((axis) => path[index - 1][axis] + fraction * (path[index][axis] - path[index - 1][axis])) as Point;
        const share = driveTimes
          ? (driveTimes[index - 1] + fraction * (driveTimes[index] - driveTimes[index - 1])) / driveTimes[driveTimes.length - 1]
          : position / length;
        const time = departure + share * route.duration * 1000;
        return { time: new Date(time).toISOString(), forecast: await forecastAt(point, time) };
      }));
      const sample = mostRelevantRouteSample(samples);
      return {
        path: path.slice(start, end + 1),
        incomplete: samples.some(({ forecast }) => !forecast?.trim()),
        ...sample,
        ...routeWeatherImpact(sample.forecast)
      };
    }));
    return NextResponse.json({ segments, minutes: Math.max(1, Math.round(route.duration / 60)), ...(useHosted ? { provider: "openrouteservice" } : {}) });
  } catch {
    return NextResponse.json({ error: "A driving route could not be loaded. Move the pins closer to the road and try again." }, { status: 502 });
  }
}
