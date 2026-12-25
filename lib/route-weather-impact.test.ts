import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cumulativeDriveTimes, mostRelevantRouteSample, routeWeatherImpact } from "./route-weather-impact";

test("distinguishes ordinary rain from freezing rain and heavy rain", () => {
  assert.equal(routeWeatherImpact("Chance Rain Showers").level, "wet");
  assert.equal(routeWeatherImpact("Chance Freezing Rain").level, "caution");
  assert.equal(routeWeatherImpact("Heavy Rain").level, "caution");
  assert.equal(routeWeatherImpact("Freezing Fog").level, "caution");
  assert.match(routeWeatherImpact("Blowing Snow").message, /slick spots and poor visibility/);
  assert.equal(routeWeatherImpact("Very Windy").level, "caution");
});

test("leads with condition-specific driving guidance without asserting a hazard is present", () => {
  assert.match(routeWeatherImpact("Chance Rain Showers").message, /If it rains, leave extra room to stop/);
  assert.match(routeWeatherImpact("Freezing Rain").message, /If roads get slick/);
  assert.match(routeWeatherImpact("Areas Of Fog").message, /If visibility drops/);
  assert.match(routeWeatherImpact("Flooding").message, /Turn around if you encounter/);
  assert.match(routeWeatherImpact(" ").message, /Forecast incomplete/);
  assert.equal(routeWeatherImpact("Sunny").message, "No major travel impacts expected.");
});

test("caution wins when either sampled point shows a hazard", () => {
  const samples = [{ forecast: "Sunny" }, { forecast: "Sleet" }];
  assert.equal(mostRelevantRouteSample(samples), samples[1]);
  assert.equal(mostRelevantRouteSample([{ forecast: null }, samples[1]]), samples[1]);
});

test("missing coverage is not labeled clear", () => {
  assert.equal(routeWeatherImpact(mostRelevantRouteSample([{ forecast: "Sunny" }, { forecast: null }]).forecast).level, "unknown");
});

test("an incomplete stretch keeps the rain forecast and its time in either order", () => {
  const rain = { forecast: "Rain Likely", time: "07:20" };
  const missing = { forecast: null, time: "07:25" };
  assert.equal(mostRelevantRouteSample([rain, missing]), rain);
  assert.equal(mostRelevantRouteSample([missing, rain]), rain);
  assert.equal(mostRelevantRouteSample([rain, { forecast: "Fog", time: "07:25" }]).forecast, "Fog");
});

test("uses uneven driving times only for aligned, valid route edge data", () => {
  assert.deepEqual(cumulativeDriveTimes(3, [10, 50, 20]), [0, 10, 60, 80]);
  assert.equal(cumulativeDriveTimes(2, [10]), null);
  assert.equal(cumulativeDriveTimes(2, [10, -1]), null);
  assert.equal(cumulativeDriveTimes(2, [0, 0]), null);
});
