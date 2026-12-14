import { strict as assert } from "node:assert";
import { test } from "node:test";
import { schoolImpactForPeriod } from "./weather";
import { forecastTakeaway, simpleForecast, wetWeather, windWords } from "./forecast-language";

test("the detailed overnight bulletin stays out of the takeaway", () => {
  const report = "Rain likely and patchy fog before 10pm, then patchy fog and a slight chance of rain between 4am and 5am. Cloudy, with a low around 58. South wind 7 to 14 mph, with gusts as high as 31 mph. Chance of precipitation is 70%.";
  assert.equal(forecastTakeaway("Rain Likely then Chance Rain", 70, report),
    "Rain likely. Patchy fog could make it harder to see.");
  assert.equal(forecastTakeaway("Rain", 97, "Rain."), "Rain very likely. Bring a rain jacket.");
});

test("chance labels distinguish snow, rain, possible hazards and missing data", () => {
  assert.deepEqual(wetWeather(97, "Rain"), { label: "Rain", likelihood: "Very likely", detail: "97% chance of precipitation" });
  assert.equal(simpleForecast("Snow Showers Likely", 60), "Snow likely");
  assert.equal(simpleForecast("Rain and a Slight Chance of Thunderstorms", 97), "Thunderstorms possible");
  assert.equal(simpleForecast("Chance Freezing Rain", 30), "Freezing rain possible");
  assert.equal(wetWeather(null, null).likelihood, "Unavailable");
  assert.equal(wetWeather(0, "Sunny").likelihood, "Unlikely");
});

test("wind wording respects ranges, gusts, calm and missing readings", () => {
  assert.equal(windWords("0 mph").label, "Calm");
  assert.equal(windWords("7 to 14 mph").label, "Light breeze");
  assert.equal(windWords("10 to 18 mph").label, "Breezy");
  assert.deepEqual(windWords("7 to 14 mph", "31 mph"), { label: "Strong gusts", detail: "7 to 14 mph, gusts up to 31 mph" });
  assert.equal(windWords(null).label, "Unavailable");
});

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
