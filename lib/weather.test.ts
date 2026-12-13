import { strict as assert } from "node:assert";
import { test } from "node:test";
import { schoolImpactForPeriod } from "./weather";

test("rain at any probability does not raise school operations risk", () => {
  for (const shortForecast of ["Rain", "Heavy Rain", "Rain and Thunderstorms"]) {
    const period = {
      shortForecast,
      detailedForecast: "Chance of precipitation is 100%.",
      probabilityOfPrecipitation: { value: 100 }
    };
    assert.deepEqual(schoolImpactForPeriod(period), {
      level: "Low",
      reason: "Outdoor activities may be affected."
    });
  }
});

test("operations hazards still elevate the outlook when rain is also forecast", () => {
  for (const [detailedForecast, level] of [
    ["Rain changing to snow.", "Medium"],
    ["Rain with severe thunderstorms.", "Medium"],
    ["Rain changing to freezing rain.", "High"],
    ["Rain may cause flash flooding.", "High"]
  ]) {
    assert.equal(schoolImpactForPeriod({ shortForecast: "Rain", detailedForecast }).level, level);
  }
});
