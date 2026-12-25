"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Clock3, LoaderCircle, LocateFixed, MapPin, X } from "lucide-react";
import type { LayerGroup, Map } from "leaflet";
import "leaflet/dist/leaflet.css";
import { simpleForecast } from "@/lib/forecast-language";

type Point = [number, number];
type Segment = { path: Point[]; time: string; forecast: string | null; message: string; level: "normal" | "wet" | "caution" | "unknown"; incomplete?: boolean };
type Result = { minutes: number; segments: Segment[]; provider?: "openrouteservice" };
const colors = { normal: "#176946", wet: "#2159ba", caution: "#a74b05", unknown: "#626c79" };
const forecastLabels = { normal: "No hazard identified", wet: "Wet roads possible", caution: "Travel impacts possible", unknown: "Forecast unavailable" };
const hasGap = (segment: Segment) => segment.incomplete || segment.level === "unknown";
const mapPoint = ([lon, lat]: Point): Point => [lat, lon];
const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
const schoolLayer = "https://mdgeodata.md.gov/imap/rest/services/Education/MD_EducationFacilities/FeatureServer/5/query";
type School = { properties: { OBJECTID: number; SCHOOL_NAME: string }; geometry: { coordinates: Point } };
type District = { county: string; slug: string; latitude: number; longitude: number };

const shortName = (district: District) => district.slug === "baltimore-county" ? district.county : district.county.replace(/ County$/, "");
const directoryName = (district: District) => district.slug === "baltimore-county" ? district.county : district.county.replace(/ County$/, "");

export function RouteWeather({ district, districts }: { district: District; districts: District[] }) {
  const { county, slug, latitude, longitude } = district;
  const [destSlug, setDestSlug] = useState(slug);
  const destDistrict = districts.find((option) => option.slug === destSlug) ?? district;
  const crossCounty = destDistrict.slug !== slug;
  const schoolsGroup = useRef<LayerGroup | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const takeaway = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const pending = useRef(false);
  const [ready, setReady] = useState(false);
  const [start, setStart] = useState<Point | null>(null);
  const [end, setEnd] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [located, setLocated] = useState(false);
  const [later, setLater] = useState(false);
  const [departure, setDeparture] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [schoolError, setSchoolError] = useState(false);
  const [schoolList, setSchoolList] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState("");
  const [centerEnd, setCenterEnd] = useState(false);
  const selectedSchool = schoolList.find(({ properties }) => String(properties.OBJECTID) === schoolId);
  const destination = selectedSchool?.geometry.coordinates ?? (centerEnd ? ([destDistrict.longitude, destDistrict.latitude] as Point) : end);
  const locked = busy || locating;
  const primary = result?.segments.find(s => s.level === "caution") ??
    result?.segments.find(s => s.level === "wet") ?? result?.segments.find(s => s.level === "unknown") ?? result?.segments[0];
  const incomplete = result?.segments.some(hasGap);
  const action = busy ? "Checking your route..." : !start ? "Tap map to set start" : !destination ? "Choose a destination" :
    later && !departure ? "Choose a departure time" : result ? "Refresh route weather" : "Check route weather";

  function resetForecast() {
    setResult(null);
    setError("");
  }

  function chooseSchool(id: string) {
    setSchoolId(id === "center" ? "" : id);
    setCenterEnd(id === "center");
    setEnd(null);
    resetForecast();
  }

  function chooseDestCounty(next: string) {
    setDestSlug(next);
    setSchoolId("");
    setCenterEnd(false);
    setEnd(null);
    setSchoolList([]);
    setSchoolError(false);
    resetForecast();
  }

  function startAtCenter() {
    setStart([longitude, latitude]);
    setLocated(false);
    resetForecast();
  }

  function locate() {
    if (pending.current) return;
    if (!navigator.geolocation) {
      setError("Location unavailable. Tap the map to set your start.");
      return;
    }
    resetForecast();
    pending.current = true;
    setLocating(true);
    const finish = () => { pending.current = false; setLocating(false); };
    navigator.geolocation.getCurrentPosition(({ coords: { latitude: lat, longitude: lon } }) => {
      finish();
      if (lon < -80 || lon > -74 || lat < 37 || lat > 41) {
        setError("Outside the Maryland area. Tap the map to choose a start nearby.");
        return;
      }
      setStart([lon, lat]);
      setLocated(true);
      map.current?.setView([lat, lon], 14);
    }, () => {
      finish();
      setError("Location unavailable. Tap the map to set your start.");
    }, { timeout: 8000, maximumAge: 30000 });
  }

  useEffect(() => {
    if (!ready || !crossCounty || start || destination) return;
    void import("leaflet").then((L) => {
      map.current?.fitBounds(L.latLngBounds([[latitude, longitude], [destDistrict.latitude, destDistrict.longitude]]), { padding: [40, 40], maxZoom: 11, animate: false });
    });
  }, [ready, crossCounty, destDistrict, latitude, longitude, start, destination]);

  useEffect(() => {
    if (result) takeaway.current?.scrollIntoView({ block: "nearest" });
  }, [result]);

  useEffect(() => {
    let active = true;
    let observer: ResizeObserver | undefined;
    void import("leaflet").then((L) => {
      if (!active || !container.current) return;
      const instance = L.map(container.current, { scrollWheelZoom: false }).setView([latitude, longitude], 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(instance);
      map.current = instance;
      observer = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
      observer.observe(container.current);
      layer.current = L.layerGroup().addTo(instance);
      setReady(true);
      schoolsGroup.current = L.layerGroup().addTo(instance);
      instance.attributionControl.addAttribution('<a href="https://mdgeodata.md.gov/imap/rest/services/Education/MD_EducationFacilities/FeatureServer/5">Maryland iMAP schools</a>');
    }).catch(() => { if (active) setError("The map could not be loaded."); });
    return () => { active = false; observer?.disconnect(); map.current?.remove(); map.current = null; layer.current = null; schoolsGroup.current = null; };
  }, [county, slug, latitude, longitude]);

  useEffect(() => {
    const instance = map.current;
    const schools = schoolsGroup.current;
    if (!ready || !instance || !schools) return;
    let active = true;
    let drawSchools: (() => void) | undefined;
    void import("leaflet").then((L) => {
        const directoryCounty = directoryName(destDistrict);
        const schoolQuery = new URLSearchParams({
          where: `County = '${directoryCounty.replace(/'/g, "''")}'`,
          outFields: "OBJECTID,SCHOOL_NAME",
          outSR: "4326",
          f: "geojson"
        });
        void fetch(`${schoolLayer}?${schoolQuery}`).then(async (response) => {
          if (!response.ok) throw new Error("Schools unavailable");
          const { features } = await response.json() as { features?: School[] };
          const entries = features?.filter(({ geometry, properties }) => geometry?.coordinates?.length === 2 && properties?.SCHOOL_NAME?.trim())
            .sort((a, b) => a.properties.SCHOOL_NAME.localeCompare(b.properties.SCHOOL_NAME));
          if (!entries?.length) throw new Error("Schools unavailable");
          if (!active) return;
          setSchoolList(entries);
          drawSchools = function drawSchools() {
            schools.clearLayers();
            if (instance.getZoom() < 10) return;
            const bounds = instance.getBounds().pad(0.15);
            for (const { properties, geometry } of entries ?? []) {
              if (!geometry || !properties.SCHOOL_NAME || !bounds.contains(mapPoint(geometry.coordinates))) continue;
              const name = properties.SCHOOL_NAME;
              const label = document.createElement("span");
              label.textContent = name;
              L.marker(mapPoint(geometry.coordinates), {
                title: name, alt: name, icon: L.divIcon({
                  className: "rounded-full border-2 border-white bg-indigo-700 shadow",
                  iconSize: [14, 14]
                })
              }).bindTooltip(label, { permanent: instance.getZoom() >= 13, direction: "right", offset: [7, 0] })
                .on("click", () => {
                  if (pending.current) return;
                  chooseSchool(String(properties.OBJECTID));
                })
                .addTo(schools);
            }
          }
          instance.on("moveend", drawSchools);
          drawSchools();
        }).catch(() => { if (active) setSchoolError(true); });
    });
    return () => { active = false; if (drawSchools) instance.off("moveend", drawSchools); schools.clearLayers(); };
  }, [ready, destDistrict]);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance || (start && destination)) return;
    const drop = ({ latlng }: import("leaflet").LeafletMouseEvent) => {
      if (pending.current) return;
      const point: Point = [latlng.lng, latlng.lat];
      if (!start) setStart(point);
      else setEnd(point);
      resetForecast();
    };
    instance.on("click", drop);
    return () => { instance.off("click", drop); };
  }, [ready, start, destination]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    void import("leaflet").then((L) => {
      const group = layer.current;
      if (!active || !group) return;
      group.clearLayers();
      result?.segments.forEach((segment, i) => {
        const detail = document.createElement("div");
        detail.textContent = `Stretch ${i + 1} · Around ${time.format(new Date(segment.time))} ET. ${segment.message}${segment.forecast ? " " + simpleForecast(segment.forecast) + "." : ""}`;
        if (segment.incomplete && segment.level !== "unknown") detail.textContent += " Partial forecast.";
        L.polyline(segment.path.map(mapPoint), { color: colors[segment.level], weight: 7, dashArray: hasGap(segment) ? "7 7" : undefined }).bindPopup(detail).addTo(group);
      });
      [start, destination].forEach((pin, i) => pin && L.marker(mapPoint(pin), {
        zIndexOffset: 1000, interactive: false, keyboard: false,
        icon: L.divIcon({
          html: i ? "B" : "A", iconSize: [30, 30],
          className: `grid place-items-center rounded-full border-2 border-white text-sm font-bold text-white shadow-md ${i ? "bg-emerald-700" : "bg-bay"}`
        })
      }).addTo(group));
      if (!result && start && destination) {
        map.current?.fitBounds([mapPoint(start), mapPoint(destination)], { padding: [32, 32], maxZoom: 15, animate: false });
      } else if (!start && destination) {
        // Keep the school visible above the attribution and clear of the zoom buttons.
        map.current?.panInside(mapPoint(destination), {
          paddingTopLeft: [72, 24], paddingBottomRight: [24, 44], animate: false
        });
      }
      if (result) map.current?.fitBounds(L.latLngBounds(result.segments.flatMap((segment) => segment.path.map(mapPoint))), { padding: [28, 28], maxZoom: 16, animate: false });
    });
    return () => { active = false; };
  }, [start, destination, ready, result]);

  async function plan() {
    if (!start || !destination || pending.current) return;
    const when = later ? new Date(departure) : new Date();
    if (!Number.isFinite(when.getTime()) || when.getTime() < Date.now() - 60000 || when.getTime() > Date.now() + 6 * 86400000) {
      setError("Pick a departure in the next six days.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/route-weather", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start, end: destination, departure: when.toISOString() })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error);
      setResult(payload);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Route weather could not be loaded.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const directions = start && destination ? `https://www.google.com/maps/dir/?api=1&origin=${mapPoint(start).join(",")}&destination=${mapPoint(destination).join(",")}&travelmode=driving` : "";

  return (
    <section aria-labelledby="route-weather-heading" className="grid min-w-0 gap-3 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-x-6">
      <h2 id="route-weather-heading" className="sr-only">Route weather in {county}</h2>
      <div className="min-w-0 lg:col-start-1">
        <div className="flex min-h-12 items-center gap-2 border-b border-slate-200">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-bay text-xs font-bold text-white">A</span>
          <span className="flex-1 text-sm font-medium text-ink">{start ? located ? "My location" : "Start pin" : "Start"}</span>
          {start ? (
            <button type="button" aria-label="Remove start" title="Remove start" disabled={locked} className="grid h-11 w-11 place-items-center text-slate-600"
              onClick={() => { setStart(null); setLocated(false); resetForecast(); }}><X size={19} /></button>
          ) : (
            <>
              <button type="button" disabled={locked || !ready} onClick={startAtCenter} className="inline-flex min-h-11 items-center text-sm font-semibold text-bay disabled:opacity-60">
                {shortName(district)} center
              </button>
              <button type="button" disabled={locked || !ready} onClick={locate} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-bay disabled:opacity-60">
                {locating ? <LoaderCircle className="animate-spin" size={17} /> : <LocateFixed size={17} />}
                {locating ? "Locating..." : "My location"}
              </button>
            </>
          )}
        </div>
        <div className="flex min-h-12 items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-700 text-xs font-bold text-white">B</span>
          <label className="sr-only" htmlFor="destination-county">Destination county</label>
          <select id="destination-county" value={destSlug} disabled={locked} onChange={(e) => chooseDestCounty(e.target.value)}
            className="min-h-11 min-w-0 flex-1 truncate bg-white text-base font-medium text-ink">
            {districts.map((option) => <option key={option.slug} value={option.slug}>{option.slug === slug ? `${option.county} (same county)` : `To ${option.county}`}</option>)}
          </select>
        </div>
        <div className="flex min-h-12 items-center gap-2 pl-8">
          <select aria-label="Destination school" value={centerEnd ? "center" : schoolId} disabled={locked}
            onChange={(e) => chooseSchool(e.target.value)}
            className="min-h-11 min-w-0 flex-1 truncate bg-white text-base font-medium text-ink disabled:opacity-100">
            <option value="">{end ? "Destination pin" : schoolError ? "Tap map for destination" : schoolList.length ? "Choose school or tap map" : "Loading schools..."}</option>
            <option value="center">{`Center of ${shortName(destDistrict)}`}</option>
            {schoolList.map(({ properties }) => <option key={properties.OBJECTID} value={properties.OBJECTID}>{properties.SCHOOL_NAME}</option>)}
          </select>
          {destination && <button type="button" aria-label="Remove destination" title="Remove destination" disabled={locked}
            onClick={() => chooseSchool("")} className="grid h-11 w-11 place-items-center text-slate-600"><X size={19} /></button>}
        </div>
        {schoolError && <p className="text-sm text-slate-600">School list unavailable. Set both pins on the map.</p>}
      </div>

      <div className="relative isolate min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-3">
        <div ref={container} aria-label={`Map of ${county}`} className="isolate h-[clamp(14rem,33svh,22rem)] w-full rounded-lg bg-slate-100 lg:absolute lg:inset-0 lg:h-full" />
        {!ready && !error && <div className="absolute inset-0 grid place-items-center"><LoaderCircle className="animate-spin text-bay" aria-label="Loading map" /></div>}
      </div>

      <div className="min-w-0 space-y-2 lg:col-start-1">
        <div className="flex items-center gap-3">
          <Clock3 size={18} className="shrink-0 text-slate-500" aria-hidden />
          <div role="group" aria-label="Departure" className="grid flex-1 grid-cols-2 rounded-lg bg-blue-50 p-1">
            {[false, true].map((custom) => (
              <button key={String(custom)} type="button" disabled={locked} aria-pressed={later === custom}
                onClick={() => { if (custom !== later) { setLater(custom); resetForecast(); } }}
                className={`min-h-11 rounded-md text-sm font-semibold ${later === custom ? "bg-white text-bay shadow-sm" : "text-slate-600"}`}>
                {custom ? "Set time" : "Leave now"}
              </button>
            ))}
          </div>
        </div>
        {later && <label className="block text-sm font-medium text-ink">Departure (device time)
          <input type="datetime-local" value={departure} onChange={(event) => { setDeparture(event.target.value); resetForecast(); }}
            disabled={locked} className="mt-1 block min-h-12 w-full min-w-0 rounded-md border border-slate-300 bg-white px-2 text-base" />
        </label>}
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <button type="button" aria-label={action} aria-live="polite" disabled={!ready || !start || !destination || locked || (later && !departure)}
          onClick={() => void plan()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-bay px-3 text-base font-semibold text-white disabled:bg-slate-100 disabled:text-slate-600">
          {busy ? <LoaderCircle aria-hidden size={18} className="animate-spin" /> : <MapPin aria-hidden size={18} />}
          {action}
        </button>
        {!result && <p className="text-xs leading-5 text-slate-600">Checking sends both pins to a routing service. A nearby landmark works too.</p>}
      </div>
      <div className="min-w-0 lg:col-start-1">
        {result && primary && (
          <div ref={takeaway} role="status" className="scroll-mb-16 rounded-lg bg-ice p-4">
            <p className="text-sm font-semibold text-slate-600">About {result.minutes} min by car</p>
            <h3 className="mt-1 text-xl font-bold" style={{ color: colors[primary.level] }}>
              {primary.level === "normal" ? "No major weather impacts expected" : primary.level === "unknown" ? "Forecast incomplete" : simpleForecast(primary.forecast)}
            </h3>
            {primary.level !== "normal" && primary.level !== "unknown" && <p className="mt-1 text-sm text-ink">{primary.message}</p>}
            {incomplete && <p className="mt-1 text-sm font-semibold text-ink">Forecast data is missing along dashed sections.</p>}
            <p className="mt-2 text-xs text-slate-600">Forecast only, not live road or traffic conditions.</p>
          </div>
        )}
        {directions && <a href={directions} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-bay">Open in Google Maps <ArrowUpRight size={16} /></a>}
      </div>
      {result && (
        <div className="lg:col-span-2">
          <details>
            <summary className="cursor-pointer py-3 text-sm font-semibold text-ink">Weather along the route</summary>
            <ul aria-label="Route colors" className="mb-3 flex flex-wrap gap-3 text-sm text-slate-700">
              {[...new Set(result.segments.map(({ level }) => level))].map(level => (
                <li key={level} className="flex items-center gap-2">
                  <span aria-hidden className="h-1 w-4 rounded" style={{ backgroundColor: colors[level] }} />
                  {forecastLabels[level]}
                </li>
              ))}
            </ul>
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {result.segments.map((segment, i) => <li key={i} className="rounded-md border border-slate-200 p-3 text-sm">
                <p className="font-bold" style={{ color: colors[segment.level] }}>{time.format(new Date(segment.time))} ET · {segment.forecast ? simpleForecast(segment.forecast) : forecastLabels.unknown}</p>
                <p className="mt-1 text-ink">{segment.message}</p>
                {segment.incomplete && segment.level !== "unknown" && <p className="mt-1 text-slate-600">Partial forecast</p>}
              </li>)}
            </ol>
          </details>
          {result.provider === "openrouteservice" && <p className="text-xs text-slate-600">Routing by <a className="underline" href="https://openrouteservice.org/">openrouteservice</a> (HeiGIT), map data © OpenStreetMap contributors.</p>}
        </div>
      )}
    </section>
  );
}
