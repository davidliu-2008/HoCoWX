import assert from "node:assert/strict";
import { test } from "node:test";
import { backtest } from "./backtest.mjs";

test("uses latest pre-day run, rejects leakage, and counts an abstention as a miss", () => {
  const id = { district_slug: "howard", target_date: "2026-01-12" };
  const run = (generated_at, label, fetchedAt = generated_at) => ({
    ...id, model_version: "test", generated_at,
    weather_snapshot: { fetchedAt }, prediction: { label }
  });
  const report = backtest([
    run("2026-01-11T21:00:00Z", "Delay Possible"),
    run("2026-01-12T04:30:00Z", "Monitor Conditions"),
    run("2026-01-12T05:00:00Z", "Delay Possible"),
    run("2026-01-12T04:45:00Z", "Delay Possible", "2026-01-12T04:46:00Z")
  ], [{ ...id, official_outcome: "delay", source_url: "https://status.hcpss.org/" }]);
  assert.equal(report.timingExcludedRuns, 2);
  assert.equal(report.versions.test.districtDays, 1);
  assert.equal(report.versions.test.misses, 1);
  assert.equal(report.versions.test.abstentions, 1);
  assert.equal(report.versions.test.exactAccuracy, 0);
});

test("does not report accuracy for runs without a sourced matching outcome", () => {
  const report = backtest([{ district_slug: "howard", target_date: "2026-01-12" }], [
    { district_slug: "howard", target_date: "2026-01-12", official_outcome: "delay" }
  ]);
  assert.equal(report.verifiedDistrictDays, 0);
  assert.deepEqual(report.versions, {});
});
