import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const outcomes = new Set(["normal", "delay", "closure", "early_dismissal"]);
const labels = new Map([
  ["Normal Operations Likely", "normal"], ["Delay Possible", "delay"],
  ["Closure Possible", "closure"], ["Early Dismissal Possible", "early_dismissal"]
]);
const easternDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit"
});
const key = ({ district_slug, target_date }) => JSON.stringify([district_slug, target_date]);

export function backtest(runs, records) {
  const verified = new Map();
  for (const record of records) {
    if (!outcomes.has(record.official_outcome) || !/^https?:\/\//i.test(record.source_url ?? "")) continue;
    const id = key(record);
    if (verified.has(id)) throw new Error("Duplicate verified district-day outcome");
    verified.set(id, record.official_outcome);
  }
  const selected = new Map();
  let unmatched = 0;
  let excludedTiming = 0;
  for (const run of runs) {
    if (!verified.has(key(run))) { unmatched++; continue; }
    const issued = Date.parse(run.generated_at);
    const fetched = Date.parse(run.weather_snapshot?.fetchedAt);
    if (!Number.isFinite(issued) || !Number.isFinite(fetched) || fetched > issued ||
        easternDate.format(issued) >= run.target_date) {
      excludedTiming++;
      continue;
    }
    const id = JSON.stringify([run.model_version, key(run)]);
    if ((selected.get(id)?.issued ?? -Infinity) < issued) selected.set(id, { run, issued });
  }
  const versions = new Map();
  for (const { run } of selected.values()) {
    const actual = verified.get(key(run));
    const predicted = labels.get(run.prediction?.label) ?? "abstain";
    const version = versions.get(run.model_version) ?? {
      districtDays: 0, correct: 0, normalBaselineCorrect: 0, abstentions: 0,
      hits: 0, misses: 0, falseAlarms: 0, confusion: {}
    };
    version.districtDays++;
    version.correct += Number(actual === predicted);
    version.normalBaselineCorrect += Number(actual === "normal");
    version.abstentions += Number(predicted === "abstain");
    const calledDisruption = predicted !== "normal" && predicted !== "abstain";
    version.hits += Number(calledDisruption && actual !== "normal");
    version.misses += Number(!calledDisruption && actual !== "normal");
    version.falseAlarms += Number(calledDisruption && actual === "normal");
    const cells = version.confusion[actual] ??= {};
    cells[predicted] = (cells[predicted] ?? 0) + 1;
    versions.set(run.model_version, version);
  }
  return {
    verifiedDistrictDays: verified.size, unmatchedRuns: unmatched, timingExcludedRuns: excludedTiming,
    versions: Object.fromEntries([...versions].map(([name, v]) => [name, {
      ...v, exactAccuracy: v.correct / v.districtDays,
      normalBaselineAccuracy: v.normalBaselineCorrect / v.districtDays
    }]))
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [runs, outcomesFile] = process.argv.slice(2);
  if (!runs || !outcomesFile) throw new Error("Usage: node scripts/backtest.mjs forecast-runs.json official-outcomes.json");
  const result = backtest(JSON.parse(await readFile(runs, "utf8")), JSON.parse(await readFile(outcomesFile, "utf8")));
  console.log(JSON.stringify(result, null, 2));
  if (!Object.keys(result.versions).length) process.exitCode = 1;
}
