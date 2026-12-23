// @vitest-environment node

import { describe, expect, test } from "vitest";
import { calendarEventSchema } from "~/server/calendar/security";

const event = {
  summary: "Study Group",
  location: "Library",
  description: "Homework",
  start: { dateTime: "2030-01-15T14:00:00Z", timeZone: "America/New_York" },
  end: { dateTime: "2030-01-15T15:00:00Z", timeZone: "America/New_York" },
};

describe("Calendar event validation contract", () => {
  test("accepts the maximum supported attendee and reminders", () => {
    const input = {
      ...event,
      attendees: [{ email: "student@cmu.edu" }],
      reminders: {
        useDefault: false,
        overrides: Array.from({ length: 5 }, () => ({
          method: "popup",
          minutes: 30,
        })),
      },
    };

    expect(calendarEventSchema.parse(input)).toEqual(input);
  });

  test.each([
    { ...event, summary: "" },
    { ...event, calendarId: "other-calendar" },
    { ...event, end: event.start },
    { ...event, attendees: [{ email: "not-an-email" }] },
    { ...event, attendees: [{ email: "a@cmu.edu" }, { email: "b@cmu.edu" }] },
    {
      ...event,
      reminders: {
        useDefault: false,
        overrides: Array.from({ length: 6 }, () => ({ method: "popup", minutes: 30 })),
      },
    },
    { ...event, start: { dateTime: "invalid", timeZone: "America/New_York" } },
  ])("rejects invalid input %#", (input) => {
    expect(calendarEventSchema.safeParse(input).success).toBe(false);
  });

  test.each(["Z", "+00:00", "+01:30", "-05:00"])(
    "accepts a Calendar timestamp with the %s offset",
    (offset) => {
      const input = {
        ...event,
        start: { ...event.start, dateTime: `2030-01-15T14:00:00${offset}` },
        end: { ...event.end, dateTime: "2030-01-16T15:00:00Z" },
      };
      expect(calendarEventSchema.parse(input)).toEqual(input);
    },
  );

  test.each(["+0000", "+0130", "-0500"])(
    "rejects a Calendar timestamp with the non-colon %s offset",
    (offset) => {
      const input = {
        ...event,
        start: { ...event.start, dateTime: `2030-01-15T14:00:00${offset}` },
        end: { ...event.end, dateTime: "2030-01-16T15:00:00Z" },
      };
      expect(calendarEventSchema.safeParse(input).success).toBe(false);
    },
  );

  test("rejects an oversized attendee array without a per-item issue list", () => {
    const result = calendarEventSchema.safeParse({
      ...event,
      attendees: Array.from({ length: 1_000 }, () => ({ email: "invalid" })),
    });

    expect(result.success).toBe(false);
    if (result.success) throw new Error("Expected an invalid event");
    expect(result.error.issues.length).toBeLessThanOrEqual(2);
    expect(result.error.issues.some((issue) => issue.path[0] === "attendees"))
      .toBe(true);
  });

  test("rejects an oversized reminder array without a per-item issue list", () => {
    const result = calendarEventSchema.safeParse({
      ...event,
      reminders: {
        useDefault: false,
        overrides: Array.from({ length: 1_000 }, () => ({
          method: "invalid",
          minutes: -1,
        })),
      },
    });

    expect(result.success).toBe(false);
    if (result.success) throw new Error("Expected an invalid event");
    expect(result.error.issues.length).toBeLessThanOrEqual(2);
    expect(result.error.issues.some((issue) => issue.path[0] === "reminders"))
      .toBe(true);
  });
});
