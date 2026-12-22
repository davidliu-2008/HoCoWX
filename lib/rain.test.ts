import { strict as assert } from "node:assert";
import { test } from "node:test";
import { formatInches, hourRainTier, rainInfo, rainfallInches } from "./rain";

const day = (detailed: string, chance: number | null = 80, short = "Rain") => [{ shortForecast: short, detailedForecast: detailed, chance }];

test("rainfall amounts are read from NWS wording", () => {
  assert.deepEqual(rainfallInches("Rain. New rainfall amounts between 1 and 2 inches possible."), { low: 1, high: 2 });
  assert.deepEqual(rainfallInches("Showers likely. New rainfall amounts between a half and three quarters of an inch possible."), { low: 0.5, high: 0.75 });
  assert.deepEqual(rainfallInches("Rain likely. New precipitation amounts of less than a tenth of an inch possible."), { low: 0, high: 0.1 });
  assert.deepEqual(rainfallInches("Rain. Rainfall amounts around one inch."), { low: 1, high: 1 });
  assert.deepEqual(rainfallInches("Rain. New rainfall amounts between a tenth and quarter of an inch possible."), { low: 0.1, high: 0.25 });
  assert.equal(rainfallInches("Snow. New snow accumulation of 2 to 4 inches possible."), null);
  assert.equal(rainfallInches("Mostly sunny."), null);
});

test("rain tiers deepen with expected totals and add overnight rain", () => {
  assert.equal(rainInfo(day("Sunny.", 0, "Sunny")).tier, "none");
  assert.equal(rainInfo(day("Rain. New rainfall amounts less than a tenth of an inch possible.")).tier, "light");
  assert.equal(rainInfo(day("Rain. New rainfall amounts between a half and three quarters of an inch possible.")).tier, "moderate");
  assert.equal(rainInfo(day("Rain. New rainfall amounts between 1 and 2 inches possible.")).tier, "heavy");
  assert.equal(rainInfo(day("Rain. New rainfall amounts between 2 and 3 inches possible.")).tier, "very-heavy");

  const combined = rainInfo([
    ...day("Rain after 1pm. New rainfall amounts between a half and three quarters of an inch possible."),
    ...day("Rain, heavy at times. New rainfall amounts between 1 and 2 inches possible.", 100)
  ]);
  assert.equal(combined.tier, "very-heavy");
  assert.equal(combined.inchesLow, 1.5);
  assert.equal(combined.inchesHigh, 2.75);
  assert.equal(combined.drops, 4);
});

test("rain without amounts falls back to chance and wording, and ignores unlikely rain", () => {
  assert.equal(rainInfo(day("A chance of showers.", 20, "Slight Chance Showers")).tier, "none");
  assert.equal(rainInfo(day("A chance of showers.", 40, "Chance Showers")).tier, "light");
  assert.equal(rainInfo(day("Rain likely.", 80)).tier, "moderate");
  assert.equal(rainInfo(day("Heavy rain likely.", 90, "Heavy Rain")).tier, "heavy");
  assert.equal(rainInfo(day("Freezing rain possible.", 60, "Freezing Rain")).tier, "none");
});

test("inch ranges are described the way forecasters write them", () => {
  assert.equal(formatInches(1, 2), "1–2 in");
  assert.equal(formatInches(1.25, 2.75), "1¼–2¾ in");
  assert.equal(formatInches(0.5, 0.75), "½–¾ in");
  assert.equal(formatInches(0, 0.1), "under 0.1 in");
  assert.equal(formatInches(1, 1), "about 1 in");
  assert.equal(formatInches(null, null), null);
});

test("hourly rain tiers follow wording and chance", () => {
  assert.equal(hourRainTier("Sunny", 0), "none");
  assert.equal(hourRainTier("Light Rain", 60), "light");
  assert.equal(hourRainTier("Rain", 80), "moderate");
  assert.equal(hourRainTier("Heavy Rain", 90), "very-heavy");
  assert.equal(hourRainTier("Rain And Thunderstorms", 80), "heavy");
  assert.equal(hourRainTier("Rain", 10), "none");
  assert.equal(hourRainTier("Freezing Rain", 80), "none");
});
