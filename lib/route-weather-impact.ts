export function routeWeatherImpact(forecast: string | null) {
  if (!forecast) return { level: "unknown", message: "Forecast unavailable at one or more sampled points." } as const;
  if (/freezing (?:rain|drizzle)|ice pellets|snow|sleet|\bice\b/i.test(forecast)) {
    return { level: "caution", message: "Roads could become slippery." } as const;
  }
  if (/thunderstorm|heavy rain|fog/i.test(forecast)) {
    return { level: "caution", message: "Visibility could drop and travel may slow." } as const;
  }
  if (/rain|showers|drizzle/i.test(forecast)) return { level: "wet", message: "Roads could be wet." } as const;
  return { level: "normal", message: "No travel hazard identified in the sampled forecast." } as const;
}

export function mostRelevantRouteSample<T extends { forecast: string | null }>(samples: T[]) {
  const priority = { normal: 0, wet: 1, unknown: 2, caution: 3 };
  return samples.reduce((best, sample) =>
    priority[routeWeatherImpact(sample.forecast).level] > priority[routeWeatherImpact(best.forecast).level] ? sample : best
  );
}

export function cumulativeDriveTimes(edgeCount: number, durations?: number[]) {
  if (durations?.length !== edgeCount || !durations.every((value) => Number.isFinite(value) && value >= 0)) return null;
  const times = [0];
  for (const duration of durations) times.push(times[times.length - 1] + duration);
  return times[times.length - 1] > 0 ? times : null;
}
