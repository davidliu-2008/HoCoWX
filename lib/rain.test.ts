import { strict as assert } from "node:assert";
import { test } from "node:test";
import { hourRainTier } from "./rain";

test("hourly rain tiers follow wording and chance", () => {
  assert.equal(hourRainTier("Sunny", 0), "none");
  assert.equal(hourRainTier("Light Rain", 60), "light");
  assert.equal(hourRainTier("Rain", 80), "moderate");
  assert.equal(hourRainTier("Heavy Rain", 90), "very-heavy");
  assert.equal(hourRainTier("Rain And Thunderstorms", 80), "heavy");
  assert.equal(hourRainTier("Rain", 10), "none");
  assert.equal(hourRainTier("Freezing Rain", 80), "none");
});
