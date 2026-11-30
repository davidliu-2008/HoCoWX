export function routeWeatherImpact(forecast: string | null) {
  if (!forecast?.trim()) return { level: "unknown", message: "Check local conditions before leaving. We couldn't assess this whole stretch." } as const;
  if (/\bflood(?:ing)?\b/i.test(forecast)) {
    return { level: "caution", message: "Turn around if you encounter a flooded road." } as const;
  }
  if (/freezing (?:rain|drizzle)|ice pellets|snow|sleet|\bice\b/i.test(forecast)) {
    return { level: "caution", message: "Allow extra time, slow down, and leave more room to stop if roads get slick." } as const;
  }
  if (/thunderstorm|heavy rain|fog/i.test(forecast)) {
    return { level: "caution", message: "Slow down and leave more space if you can't see as far ahead." } as const;
  }
  if (/rain|showers|drizzle/i.test(forecast)) return { level: "wet", message: "If it rains, leave extra room to stop behind the driver ahead." } as const;
  return { level: "normal", message: "No weather-related change to your drive is indicated at the sampled points." } as const;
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
