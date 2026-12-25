export function routeWeatherImpact(forecast: string | null) {
  if (!forecast?.trim()) return { level: "unknown", message: "Forecast incomplete. Check local conditions." } as const;
  if (/\bflood(?:ing)?\b/i.test(forecast)) {
    return { level: "caution", message: "Turn around if you encounter a flooded road." } as const;
  }
  if (/\b(?:freezing fog|blowing snow)\b/i.test(forecast)) {
    return { level: "caution", message: "Expect possible slick spots and poor visibility. Slow down if conditions worsen." } as const;
  }
  if (/\b(?:very windy|strong winds?|damaging winds?|wind gusts?)\b/i.test(forecast)) {
    return { level: "caution", message: "Gusts could push your vehicle sideways. Slow down if steering feels harder." } as const;
  }
  if (/freezing (?:rain|drizzle)|ice pellets|snow|sleet|\bice\b/i.test(forecast)) {
    return { level: "caution", message: "If roads get slick, slow down and leave extra room." } as const;
  }
  if (/thunderstorm|heavy rain|fog/i.test(forecast)) {
    return { level: "caution", message: "If visibility drops, slow down and leave extra room." } as const;
  }
  if (/rain|showers|drizzle/i.test(forecast)) return { level: "wet", message: "If it rains, leave extra room to stop." } as const;
  return { level: "normal", message: "No major travel impacts expected." } as const;
}

export function mostRelevantRouteSample<T extends { forecast: string | null }>(samples: T[]) {
  // Missing coverage rules out an all-clear, but must not mask a known impact.
  const priority = { normal: 0, unknown: 1, wet: 2, caution: 3 };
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
