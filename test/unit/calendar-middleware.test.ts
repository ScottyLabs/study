// @vitest-environment node

import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUserEligibility: vi.fn(),
  getCalendarStatus: vi.fn(),
  startCalendarAuthorization: vi.fn(),
}));

vi.mock("~/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));

vi.mock("~/server/eligibility/service", () => ({
  getUserEligibility: mocks.getUserEligibility,
}));

vi.mock("~/server/calendar/service", () => ({
  calendarOrigin: () => "https://study.example",
  getCalendarStatus: mocks.getCalendarStatus,
  startCalendarAuthorization: mocks.startCalendarAuthorization,
  getCalendarAttemptStatus: vi.fn(),
  calendarEventRequest: vi.fn(),
}));

import { api } from "~/server/api/app";
import { GET as nextGet } from "~/app/api/v1/[[...route]]/route";

function request(path: string, method = "GET", origin?: string) {
  return api.fetch(
    new Request(`http://localhost/api/v1${path}`, {
      method,
      headers: origin ? { Origin: origin } : {},
    }),
  );
}

function signIn() {
  mocks.getSession.mockResolvedValue({
    user: { id: "student-1", andrewID: "student" },
    session: { id: "session-1" },
  });
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getUserEligibility.mockReset();
  mocks.getCalendarStatus.mockReset();
  mocks.startCalendarAuthorization.mockReset();
});

describe("mounted Calendar API middleware", () => {
  test("the Next route forwards unauthenticated Calendar requests to Hono", async () => {
    mocks.getSession.mockResolvedValue(null);

    const response = await nextGet(
      new Request("http://localhost/api/v1/calendar/status"),
    );

    expect(response.status).toBe(401);
    expect(mocks.getCalendarStatus).not.toHaveBeenCalled();
  });

  test.each([
    ["/calendar/status", "GET"],
    ["/calendar/authorize", "POST"],
    ["/calendar/attempts/123", "GET"],
    ["/calendar/events", "POST"],
    ["/calendar/events/123", "PATCH"],
    ["/calendar/events/123", "DELETE"],
  ])("requires a session for %s %s", async (path, method) => {
    mocks.getSession.mockResolvedValue(null);

    expect((await request(path, method)).status).toBe(401);
    expect(mocks.getUserEligibility).not.toHaveBeenCalled();
    expect(mocks.getCalendarStatus).not.toHaveBeenCalled();
    expect(mocks.startCalendarAuthorization).not.toHaveBeenCalled();
  });

  test.each([
    ["INELIGIBLE", 403],
    ["UNAVAILABLE", 503],
  ] as const)("rejects %s eligibility", async (eligibility, status) => {
    signIn();
    mocks.getUserEligibility.mockResolvedValue(eligibility);

    expect((await request("/calendar/status")).status).toBe(status);
    expect(mocks.getCalendarStatus).not.toHaveBeenCalled();
  });

  test("allows an eligible user to read Calendar status without caching", async () => {
    signIn();
    mocks.getUserEligibility.mockResolvedValue("ELIGIBLE");
    mocks.getCalendarStatus.mockResolvedValue({ connected: true });

    const response = await request("/calendar/status");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ connected: true });
    expect(mocks.getUserEligibility).toHaveBeenCalledWith("student-1", "student");
    expect(mocks.getCalendarStatus).toHaveBeenCalledWith("student-1");
  });

  test.each([undefined, "https://other.example"])(
    "rejects a Calendar write with origin %s",
    async (origin) => {
      signIn();
      mocks.getUserEligibility.mockResolvedValue("ELIGIBLE");

      expect((await request("/calendar/authorize", "POST", origin)).status).toBe(403);
      expect(mocks.startCalendarAuthorization).not.toHaveBeenCalled();
    },
  );

  test("allows a same-origin Calendar write for an eligible session", async () => {
    signIn();
    mocks.getUserEligibility.mockResolvedValue("ELIGIBLE");
    mocks.startCalendarAuthorization.mockResolvedValue({ started: true });

    const response = await request(
      "/calendar/authorize",
      "POST",
      "https://study.example",
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ started: true });
    expect(mocks.startCalendarAuthorization).toHaveBeenCalledWith(
      "student-1",
      "session-1",
    );
  });
});
