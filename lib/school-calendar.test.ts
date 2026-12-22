import { strict as assert } from "node:assert";
import { test } from "node:test";
import { activeBreak, calendarEventOn, calendarNote, isSchoolDay, nextSchoolDay } from "./school-calendar";

test("Howard County winter break is closed and reopens Monday January 4", () => {
  assert.equal(calendarEventOn("howard", "2026-12-23"), null);
  assert.equal(calendarEventOn("howard", "2026-12-24")?.kind, "break");
  assert.equal(calendarEventOn("howard", "2027-01-01")?.kind, "break");
  assert.equal(isSchoolDay("howard", "2026-12-28"), false);
  assert.equal(nextSchoolDay("howard", "2026-12-23"), "2027-01-04");
});

test("the break outlook turns on two days ahead and off after the break", () => {
  assert.equal(activeBreak("howard", "2026-12-21"), null);
  const early = activeBreak("howard", "2026-12-22");
  assert.equal(early?.startsIn, 2);
  assert.equal(early?.reopens, "2027-01-04");
  assert.equal(early?.dayNumber, 0);
  assert.equal(activeBreak("howard", "2026-12-28")?.dayNumber, 5);
  assert.equal(activeBreak("howard", "2026-12-31")?.daysUntilReopen, 4);
  assert.equal(activeBreak("howard", "2027-01-02"), null);
  assert.equal(activeBreak("howard", "2027-01-04"), null);
});

test("districts differ and unloaded districts only get state holidays", () => {
  assert.equal(calendarEventOn("prince-georges", "2026-12-21")?.kind, "break");
  assert.equal(calendarEventOn("howard", "2026-12-21"), null);
  assert.equal(calendarEventOn("montgomery", "2026-12-23")?.kind, "early");
  assert.equal(calendarEventOn("garrett", "2026-12-28"), null);
  assert.equal(calendarEventOn("garrett", "2026-12-25")?.kind, "closed");
  assert.equal(calendarEventOn("garrett", "2027-01-18")?.kind, "closed");
});

test("calendar notes describe what is happening now or coming up", () => {
  assert.match(calendarNote("howard", "2026-12-22") ?? "", /starts Thu, Dec 24.*reopen Mon, Jan 4/);
  assert.match(calendarNote("howard", "2026-12-28") ?? "", /closed through Fri, Jan 1/);
  assert.equal(calendarNote("howard", "2027-02-02"), null);
  assert.match(calendarNote("garrett", "2026-12-28") ?? "", /isn't loaded/);
});
