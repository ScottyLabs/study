// @vitest-environment node

import type { Context, Next } from "hono";
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createGroup: vi.fn(),
  updateProfile: vi.fn(),
}));

vi.mock("~/server/api/auth-middleware", () => ({
  requireEligibleSession: async (
    context: Context<{ Variables: { userId: string } }>,
    next: Next,
  ) => {
    context.set("userId", "student-1");
    await next();
  },
}));

vi.mock("~/server/api/groups", () => ({
  createGroup: mocks.createGroup,
  getGroup: vi.fn(),
  joinGroup: vi.fn(),
  leaveGroup: vi.fn(),
  listGroups: vi.fn(),
  updateGroup: vi.fn(),
}));

vi.mock("~/server/api/profile", () => ({
  addCourseCode: vi.fn(),
  blockUser: vi.fn(),
  deleteCourseCode: vi.fn(),
  getBlockingState: vi.fn(),
  getBlockImpact: vi.fn(),
  getCourseCodes: vi.fn(),
  getProfile: vi.fn(),
  unblockUser: vi.fn(),
  updateProfile: mocks.updateProfile,
  updateTheme: vi.fn(),
}));

import { api } from "~/server/api/app";

const group = {
  courseCode: " 15-112 ",
  title: " Study ",
  purpose: " Homework ",
  details: "Bring notes",
  location: " Library ",
  startTime: "2030-01-15T14:00:00Z",
  totalSeats: "4",
};

function request(path: string, method: string, body: unknown) {
  return api.fetch(new Request(`http://localhost/api/v1${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

beforeEach(() => {
  mocks.createGroup.mockResolvedValue({ id: "group-1" });
  mocks.updateProfile.mockResolvedValue({ year: "2028" });
});

describe("API validation contract", () => {
  test("coerces dates and seat counts, trims fields, and strips unknown keys", async () => {
    const response = await request("/groups", "POST", { ...group, ignored: true });
    expect(response.status).toBe(201);
    expect(mocks.createGroup).toHaveBeenCalledWith({
      courseCode: "15-112",
      title: "Study",
      purpose: "Homework",
      details: "Bring notes",
      location: "Library",
      startTime: new Date("2030-01-15T14:00:00Z"),
      totalSeats: 4,
    }, "student-1");
  });

  test.each([0, -1, 1.5, "not-a-number"])(
    "rejects invalid seat count %s before creating a group",
    async (totalSeats) => {
      const response = await request("/groups", "POST", { ...group, totalSeats });
      expect(response.status).toBe(400);
      expect(mocks.createGroup).not.toHaveBeenCalled();
    },
  );

  test("rejects an unsafe integer seat count before creating a group", async () => {
    const response = await request("/groups", "POST", {
      ...group,
      totalSeats: Number.MAX_SAFE_INTEGER + 1,
    });
    expect(response.status).toBe(400);
    expect(mocks.createGroup).not.toHaveBeenCalled();
  });

  test("accepts optional profile fields and strips unknown properties", async () => {
    const response = await request("/me/profile", "PATCH", {
      year: "2028",
      ignored: "value",
    });
    expect(response.status).toBe(200);
    expect(mocks.updateProfile).toHaveBeenCalledWith("student-1", { year: "2028" });
  });

  test("rejects profile fields beyond their existing length limit", async () => {
    const response = await request("/me/profile", "PATCH", { year: "x".repeat(51) });
    expect(response.status).toBe(400);
    expect(mocks.updateProfile).not.toHaveBeenCalled();
  });
});
