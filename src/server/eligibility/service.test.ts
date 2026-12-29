// @vitest-environment node

import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: {
    NODE_ENV: "development",
    SERVER_URL: "http://localhost:3000",
    LOCAL_SKIP_DIRECTORY_CHECK: false,
  },
  findUnique: vi.fn(),
  update: vi.fn(),
  checkDirectoryEligibility: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("~/env", () => ({ env: mocks.env }));
vi.mock("~/server/db", () => ({
  db: { user: { findUnique: mocks.findUnique, update: mocks.update } },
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
    directoryEligibility: "UNCHECKED",
    directoryCheckExpiresAt: null,
  });
  mocks.update.mockReset().mockResolvedValue({});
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
      expect(mocks.update).not.toHaveBeenCalled();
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
    expect(mocks.update).toHaveBeenCalledOnce();
  });

  test("does not grant access to a missing user or Andrew ID", async () => {
    mocks.env.LOCAL_SKIP_DIRECTORY_CHECK = true;
    expect(await getUserEligibility("user-1", null)).toBe("UNAVAILABLE");
    mocks.findUnique.mockResolvedValue(null);
    expect(await getUserEligibility("missing", "student")).toBe("UNAVAILABLE");
    expect(mocks.checkDirectoryEligibility).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  test("normal cached eligibility still applies when the opt-in is off", async () => {
    mocks.findUnique.mockResolvedValue({
      directoryEligibility: "INELIGIBLE",
      directoryCheckExpiresAt: new Date(Date.now() + 60_000),
    });
    expect(await getUserEligibility("user-1", "student")).toBe("INELIGIBLE");
    expect(mocks.checkDirectoryEligibility).not.toHaveBeenCalled();
  });
});
