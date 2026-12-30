// @vitest-environment node

import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: {
    NODE_ENV: "development",
    SERVER_URL: "http://localhost:3000",
    LOCAL_SKIP_DIRECTORY_CHECK: false,
  },
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  checkDirectoryEligibility: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("~/env", () => ({ env: mocks.env }));
vi.mock("~/server/db", () => ({
  db: { user: { findUnique: mocks.findUnique, updateMany: mocks.updateMany } },
}));
vi.mock("~/server/eligibility/directory", () => ({
  checkDirectoryEligibility: mocks.checkDirectoryEligibility,
}));

import { getUserEligibility } from "./service";

beforeEach(() => {
  mocks.env.NODE_ENV = "development";
  mocks.env.SERVER_URL = "http://localhost:3000";
  mocks.env.LOCAL_SKIP_DIRECTORY_CHECK = false;
  mocks.findUnique.mockReset().mockResolvedValue({
    andrewID: "student",
    directoryEligibility: "UNCHECKED",
    directoryCheckExpiresAt: null,
  });
  mocks.updateMany.mockReset().mockResolvedValue({ count: 1 });
  mocks.checkDirectoryEligibility.mockReset().mockResolvedValue("INELIGIBLE");
});

describe("local directory check opt-in", () => {
  test.each(["http://localhost:3000", "http://127.0.0.1:3000", "http://[::1]:3000"])(
    "bypasses the directory in development for %s without storing eligibility",
    async (url) => {
      mocks.env.LOCAL_SKIP_DIRECTORY_CHECK = true;
      mocks.env.SERVER_URL = url;

      expect(await getUserEligibility("user-1", "student")).toBe("ELIGIBLE");
      expect(mocks.checkDirectoryEligibility).not.toHaveBeenCalled();
      expect(mocks.updateMany).not.toHaveBeenCalled();
    },
  );

  test.each([
    ["development", "http://localhost:3000", false],
    ["production", "http://localhost:3000", true],
    ["test", "http://localhost:3000", true],
    ["development", "https://study.example", true],
  ])("uses the directory for mode %s, URL %s, opt-in %s", async (mode, url, enabled) => {
    mocks.env.NODE_ENV = mode;
    mocks.env.SERVER_URL = url;
    mocks.env.LOCAL_SKIP_DIRECTORY_CHECK = enabled;

    expect(await getUserEligibility("user-1", "student")).toBe("INELIGIBLE");
    expect(mocks.checkDirectoryEligibility).toHaveBeenCalledWith("student");
    expect(mocks.updateMany).toHaveBeenCalledOnce();
  });

  test("does not grant access to a missing user or Andrew ID", async () => {
    mocks.env.LOCAL_SKIP_DIRECTORY_CHECK = true;
    expect(await getUserEligibility("user-1", null)).toBe("UNAVAILABLE");
    mocks.findUnique.mockResolvedValue(null);
    expect(await getUserEligibility("missing", "student")).toBe("UNAVAILABLE");
    expect(mocks.checkDirectoryEligibility).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  test("normal cached eligibility still applies when the opt-in is off", async () => {
    mocks.findUnique.mockResolvedValue({
      andrewID: "student",
      directoryEligibility: "INELIGIBLE",
      directoryCheckExpiresAt: new Date(Date.now() + 60_000),
    });
    expect(await getUserEligibility("user-1", "student")).toBe("INELIGIBLE");
    expect(mocks.checkDirectoryEligibility).not.toHaveBeenCalled();
  });

  test("rejects a session whose Andrew ID no longer matches the user", async () => {
    mocks.findUnique.mockResolvedValue({ andrewID: "new-id", directoryEligibility: "ELIGIBLE", directoryCheckExpiresAt: new Date(Date.now() + 60_000) });
    expect(await getUserEligibility("user-1", "student")).toBe("UNAVAILABLE");
    expect(mocks.checkDirectoryEligibility).not.toHaveBeenCalled();
  });

  test("discards a directory result if the ID changed during the lookup", async () => {
    mocks.checkDirectoryEligibility.mockResolvedValue("ELIGIBLE");
    mocks.updateMany.mockResolvedValue({ count: 0 });
    expect(await getUserEligibility("user-1", "student")).toBe("UNAVAILABLE");
    expect(mocks.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "user-1", andrewID: "student" } }));
  });
});
