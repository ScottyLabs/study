// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({ renew: vi.fn(), end: vi.fn() }));
vi.mock("~/lib/oidc-auth", () => ({ renewSession: mocks.renew, endSession: mocks.end, secureCookies: false, SESSION_COOKIE: "study_session", SESSION_MAX_AGE: 604800 }));
vi.mock("~/env", () => ({ env: { SERVER_URL: "http://localhost:3000" } }));
import { GET } from "~/app/api/auth/session/route";
import { POST } from "~/app/api/auth/logout/route";
beforeEach(() => { vi.clearAllMocks(); });
test("renewal refreshes the browser cookie without exposing the token in JSON", async () => {
  mocks.renew.mockResolvedValue({ renewed: true, token: "private-token", user: { id: "user", name: "Name", email: "user@example.com", image: null, andrewID: "user" } });
  const response = await GET(new Request("http://localhost:3000/api/auth/session"));
  expect(response.headers.get("set-cookie")).toContain("study_session=private-token");
  expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  expect(JSON.stringify(await response.json())).not.toContain("private-token");
});
test("an anonymous session does not get a renewal cookie", async () => {
  mocks.renew.mockResolvedValue(null);
  const response = await GET(new Request("http://localhost:3000/api/auth/session"));
  expect(response.headers.get("set-cookie")).toBeNull();
  expect(await response.json()).toEqual({ user: null });
});
test("logout rejects other origins before deleting a session", async () => {
  expect((await POST(new Request("http://localhost:3000/api/auth/logout", { method: "POST", headers: { origin: "https://other.example" } }))).status).toBe(403);
  expect(mocks.end).not.toHaveBeenCalled();
});
