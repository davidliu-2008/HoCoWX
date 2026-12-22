// School calendar awareness for the 2026-27 school year.
//
// Dates are Eastern-time calendar days written as YYYY-MM-DD, inclusive at both ends.
// Only closures that were confirmed against a district's own published calendar are
// listed per district. Everything else falls back to the state-wide closures below,
// and the status map says so instead of guessing.

export type CalendarKind = "break" | "closed" | "early";

export type CalendarEvent = {
  start: string;
  end: string;
  kind: CalendarKind;
  label: string;
};

type DistrictCalendar = {
  events: CalendarEvent[];
  source: string;
};

const ev = (start: string, end: string | null, kind: CalendarKind, label: string): CalendarEvent => ({
  start,
  end: end ?? start,
  kind,
  label
});

// Closed in every Maryland district (state-mandated holidays that appear on each
// published calendar we checked).
const stateEvents: CalendarEvent[] = [
  ev("2026-12-25", null, "closed", "Christmas Day"),
  ev("2027-01-01", null, "closed", "New Year's Day"),
  ev("2027-01-18", null, "closed", "Martin Luther King Jr. Day")
];

export const districtCalendars: Record<string, DistrictCalendar> = {
  howard: {
    source: "https://www.hcpss.org/calendar/2026-27-dates-only/",
    events: [
      ev("2026-12-24", "2027-01-01", "break", "Winter break"),
      ev("2027-01-19", null, "closed", "Staff professional workday"),
      ev("2027-03-09", null, "closed", "Eid al-Fitr and staff workday")
    ]
  },
  montgomery: {
    source: "https://www.montgomeryschoolsmd.org/siteassets/district/calendar/2026/0775.26_2026-27_SchoolCalendar.pdf",
    events: [
      ev("2026-12-23", null, "early", "Early release before winter break"),
      ev("2026-12-24", "2027-01-03", "break", "Winter break"),
      ev("2027-02-26", null, "early", "Early release"),
      ev("2027-03-09", null, "closed", "Staff professional development day")
    ]
  },
  "anne-arundel": {
    source: "https://www.aacps.org/article/2579066",
    events: [ev("2026-12-24", "2027-01-01", "break", "Winter break")]
  },
  "prince-georges": {
    source: "https://www.pgcps.org/globalassets/featured-pages/about-pgcps/docs---about-pgcps/calendars/2026-2027-school-year-calendar.pdf",
    events: [ev("2026-12-21", "2027-01-01", "break", "Winter break")]
  },
  carroll: {
    source: "https://www.educounty.net/pdfs/maryland/carroll-county-public-schools.pdf",
    events: [
      ev("2026-12-23", null, "early", "Early dismissal before winter break"),
      ev("2026-12-24", "2027-01-01", "break", "Winter break")
    ]
  },
  "baltimore-county": {
    source: "https://educounty.net/calendars/maryland/baltimore-county-public-schools/",
    events: [ev("2026-12-24", "2027-01-03", "break", "Winter break")]
  },
  "baltimore-city": {
    source: "https://www.baltimorecityschools.org/article/2695275",
    events: [ev("2026-12-23", "2027-01-01", "break", "Winter break")]
  }
};

const occasions: Record<string, string> = {
  "12-24": "Christmas Eve",
  "12-25": "Christmas Day",
  "12-31": "New Year's Eve",
  "01-01": "New Year's Day"
};

const easternDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

export function easternDateKey(date: Date = new Date()) {
  return easternDay.format(date);
}

function keyToDate(key: string) {
  return new Date(`${key}T12:00:00Z`);
}

export function addDays(key: string, days: number) {
  const date = keyToDate(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(fromKey: string, toKey: string) {
  return Math.round((keyToDate(toKey).getTime() - keyToDate(fromKey).getTime()) / 86_400_000);
}

function isWeekend(key: string) {
  const day = keyToDate(key).getUTCDay();
  return day === 0 || day === 6;
}

export function hasDistrictCalendar(slug: string) {
  return slug in districtCalendars;
}

function eventsFor(slug: string) {
  return [...(districtCalendars[slug]?.events ?? []), ...stateEvents];
}

const kindRank: Record<CalendarKind, number> = { break: 0, closed: 1, early: 2 };

export function calendarEventOn(slug: string, key: string): CalendarEvent | null {
  const matches = eventsFor(slug).filter((event) => event.start <= key && key <= event.end);
  return matches.sort((a, b) => kindRank[a.kind] - kindRank[b.kind])[0] ?? null;
}

export function isSchoolOff(event: CalendarEvent | null) {
  return event?.kind === "break" || event?.kind === "closed";
}

export function isSchoolDay(slug: string, key: string) {
  return !isWeekend(key) && !isSchoolOff(calendarEventOn(slug, key));
}

export function nextSchoolDay(slug: string, afterKey: string) {
  let key = addDays(afterKey, 1);
  for (let guard = 0; guard < 60 && !isSchoolDay(slug, key); guard += 1) {
    key = addDays(key, 1);
  }
  return key;
}

export function occasionName(key: string) {
  return occasions[key.slice(5)] ?? null;
}

export type BreakWindow = {
  label: string;
  start: string;
  end: string;
  reopens: string;
  /** Days from today until the break starts (0 or negative once it has begun). */
  startsIn: number;
  /** 1-based day number within the break, or 0 before it begins. */
  dayNumber: number;
  totalDays: number;
  daysUntilReopen: number;
};

/**
 * The break the outlook should switch to. It turns on two days before a break begins
 * and turns itself off once the break is over, so nothing needs updating by hand.
 */
export function activeBreak(slug: string, todayKey: string, leadDays = 2): BreakWindow | null {
  const breaks = (districtCalendars[slug]?.events ?? []).filter((event) => event.kind === "break");
  const found = breaks.find((event) => event.end >= todayKey && addDays(todayKey, leadDays) >= event.start);

  if (!found) {
    return null;
  }

  const reopens = nextSchoolDay(slug, found.end);
  return {
    label: found.label,
    start: found.start,
    end: found.end,
    reopens,
    startsIn: daysBetween(todayKey, found.start),
    dayNumber: todayKey < found.start ? 0 : daysBetween(found.start, todayKey) + 1,
    totalDays: daysBetween(found.start, found.end) + 1,
    daysUntilReopen: daysBetween(todayKey, reopens)
  };
}

/** Likely-break window for districts whose calendar has not been loaded yet. */
export function inUnloadedHolidayWindow(key: string) {
  return key >= "2026-12-24" && key <= "2026-12-31";
}

const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export function formatDayKey(key: string) {
  return dayFormat.format(keyToDate(key));
}

/** One plain-language line about what the calendar says right now, or null. */
export function calendarNote(slug: string, todayKey: string): string | null {
  if (!hasDistrictCalendar(slug)) {
    return inUnloadedHolidayWindow(todayKey)
      ? "Most Maryland districts are on winter break at this time of year. This district's calendar isn't loaded here yet, so check its official site."
      : null;
  }

  const today = calendarEventOn(slug, todayKey);
  const windowInfo = activeBreak(slug, todayKey, 3);

  if (today?.kind === "break" && windowInfo) {
    return `On the school calendar: ${today.label}, schools closed through ${formatDayKey(windowInfo.end)}. Schools reopen ${formatDayKey(windowInfo.reopens)}.`;
  }

  if (today?.kind === "closed") {
    return `On the school calendar today: ${today.label}. Schools are closed.`;
  }

  if (today?.kind === "early") {
    return `On the school calendar today: ${today.label}. Students are dismissed early.`;
  }

  if (windowInfo && windowInfo.startsIn > 0) {
    return `Coming up: ${windowInfo.label.toLowerCase()} starts ${formatDayKey(windowInfo.start)}. Schools reopen ${formatDayKey(windowInfo.reopens)}.`;
  }

  return null;
}
