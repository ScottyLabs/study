// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({ search: vi.fn(), unbind: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("ldapts", async (importOriginal) => {
  const original = await importOriginal<typeof import("ldapts")>();
  return { ...original, Client: class { search = mocks.search; unbind = mocks.unbind; } };
});
import { checkDirectoryEligibility } from "./directory";

beforeEach(() => {
  mocks.search.mockReset();
  mocks.unbind.mockReset().mockResolvedValue(undefined);
});

test("searches for an exact escaped ID and permits a single student result", async () => {
  mocks.search.mockResolvedValue({ searchEntries: [{ eduPersonPrimaryAffiliation: "Student" }] });
  expect(await checkDirectoryEligibility("student*()\\\0")).toBe("ELIGIBLE");
  expect(mocks.search).toHaveBeenCalledWith("", { scope: "sub", filter: "(uid=student\\2a\\28\\29\\5c\\00)" });
  expect(mocks.unbind).toHaveBeenCalledOnce();
});

test.each([
  { searchEntries: [] },
  { searchEntries: [{ eduPersonPrimaryAffiliation: "Student" }, { eduPersonPrimaryAffiliation: "Student" }] },
  { searchEntries: [{}] },
])("does not allow zero, ambiguous, or incomplete results", async ({ searchEntries }) => {
  mocks.search.mockResolvedValue({ searchEntries });
  expect(await checkDirectoryEligibility("student")).toBe("UNAVAILABLE");
});

test("does not allow a single non-student result", async () => {
  mocks.search.mockResolvedValue({ searchEntries: [{ eduPersonPrimaryAffiliation: "Staff" }] });
  expect(await checkDirectoryEligibility("staff")).toBe("INELIGIBLE");
});
