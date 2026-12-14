// Probability is for any measurable rain or snow, not for each hazard in a mixed forecast.
export function wetWeather(chance: number | null, forecast: string | null) {
  const text = forecast ?? "";
  const snow = /snow|flurr/i.test(text);
  const ice = /freezing rain|freezing drizzle|sleet|wintry mix|ice pellets/i.test(text);
  const rain = /rain|drizzle|thunder|showers?/i.test(text.replace(/snow showers?/gi, ""));
  const label = ice || (snow && rain) ? "Winter weather" : snow ? "Snow" : rain ? "Rain" : "Wet weather";
  const likelihood = chance === null ? "Unavailable" : chance >= 80 ? "Very likely" :
    chance >= 60 ? "Likely" : chance >= 30 ? "Possible" : chance >= 15 ? "Slight chance" : "Unlikely";
  return {
    label,
    likelihood,
    detail: chance === null ? null : `${chance}% chance of precipitation`
  };
}

function speedMph(value: string | null) {
  if (/^calm$/i.test(value ?? "")) return 0;
  const speeds = value?.match(/\d+(?:\.\d+)?/g);
  return speeds?.length ? Math.max(...speeds.map(Number)) : null;
}

export function windWords(wind: string | null, gust: string | null = null) {
  const speed = speedMph(wind);
  const peak = speedMph(gust);
  const detail = [speed !== null && wind, peak !== null && `gusts up to ${gust}`].filter(Boolean).join(", ");
  const label = speed !== null && speed >= 40 ? "Strong winds" :
    peak !== null && peak >= 30 && peak > (speed ?? 0) ? "Strong gusts" :
    speed === null ? (peak === null ? "Unavailable" : "Gusty") :
    speed >= 30 ? "Very windy" : speed >= 20 ? "Windy" : speed >= 15 ? "Breezy" :
    speed >= 6 ? "Light breeze" : speed > 0 ? "Light wind" : "Calm";
  return { label, detail };
}

export function simpleForecast(forecast: string | null, chance: number | null = null) {
  if (!forecast) return "Forecast unavailable";
  const text = forecast.toLowerCase();
  const fog = text.includes("fog");
  const hazard = [
    "tornado", "hurricane", "flash flood", "blizzard", "ice storm", "snow squall",
    "freezing rain", "freezing drizzle", "sleet", "wintry mix", "severe thunderstorms",
    "thunderstorms", "thunderstorm", "heavy snow", "heavy rain", "freezing fog", "dense fog"
  ].find((word) => text.includes(word));
  if (hazard) {
    const name = hazard[0].toUpperCase() + hazard.slice(1);
    return /chance|possible|isolated|scattered|may |could /.test(text) ? name + " possible" :
      text.includes("likely") ? name + " likely" : name;
  }

  const { label, likelihood } = wetWeather(chance, forecast);
  if (label !== "Wet weather") {
    const odds = chance !== null ? likelihood.toLowerCase() :
      /chance|possible|isolated|scattered/.test(text) ? "possible" : text.includes("likely") ? "likely" : "";
    const summary = odds === "slight chance" ? "Small chance of " + label.toLowerCase() : [label, odds].filter(Boolean).join(" ");
    return fog ? summary + (text.includes("patchy fog") ? " · Patchy fog" : " · Fog") : summary;
  }
  if (fog) return text.includes("patchy") ? "Patchy fog" : "Fog";
  return forecast.replace(/\s+then\s+/gi, ", then ");
}

export function forecastTakeaway(short: string, chance: number | null, report: string | null) {
  const summary = simpleForecast(short, chance);
  const text = report || short;
  if (/\bfog\b/i.test(text)) {
    const condition = summary.split(" · ")[0];
    const fog = /patchy fog/i.test(text) ? "Patchy fog" : "Fog";
    return (/fog/i.test(condition) ? "" : condition + ". ") + fog + " could make it harder to see.";
  }
  if (summary.startsWith("Rain ") && chance !== null && chance >= 60) {
    return summary + ". Bring a rain jacket.";
  }
  return summary + ".";
}
