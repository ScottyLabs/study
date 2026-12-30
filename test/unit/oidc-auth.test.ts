// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  account: { findUnique: vi.fn(), create: vi.fn() },
  user: { create: vi.fn(), update: vi.fn() },
  session: { create: vi.fn(), findUnique: vi.fn(), deleteMany: vi.fn() },
  block: { updateMany: vi.fn() },
  grant: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("~/env", () => ({ env: { SERVER_URL: "http://localhost:3000", OAUTH_RELAY_URL: "http://localhost:8090/oauth2/callback", AUTH_ISSUER: "https://idp.example/realm", AUTH_CLIENT_ID: "study", AUTH_CLIENT_SECRET: "secret", AUTH_SECRET: "test-secret-for-oidc-flow-protection" } }));
vi.mock("~/server/db", () => ({ db: { ...mocks, $transaction: async (fn: (tx: unknown) => unknown) => fn(mocks) } }));
vi.mock("openid-client", () => ({
  discovery: vi.fn(async () => ({})), randomPKCECodeVerifier: () => "test-verifier", randomNonce: () => "test-nonce", randomState: () => "random-state", calculatePKCECodeChallenge: async () => "challenge",
  buildAuthorizationUrl: (_config: unknown, values: Record<string, string>) => { const url = new URL("https://idp.example/authorize"); Object.entries(values).forEach(([k, v]) => url.searchParams.set(k, v)); return url; },
  authorizationCodeGrant: mocks.grant,
}));
import { beginSignIn, completeSignIn, getSession, localPath } from "~/lib/oidc-auth";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.grant.mockResolvedValue({ claims: () => ({ sub: "subject", email: "student@cmu.edu", email_verified: true, name: "Student", preferred_username: "student" }) });
  mocks.account.findUnique.mockResolvedValue({ userId: "existing-user" });
  mocks.user.update.mockResolvedValue({ andrewID: "student" });
  mocks.user.create.mockResolvedValue({ id: "new-user" });
  mocks.account.create.mockResolvedValue({});
  mocks.block.updateMany.mockResolvedValue({});
  mocks.session.create.mockResolvedValue({});
});
describe("OIDC sign-in", () => {
  test("uses the existing Keycloak account and preserves its user ID", async () => {
    const start = await beginSignIn("/feed");
    const result = await completeSignIn(new Request(`http://localhost:3000/api/auth/callback?state=${start.url.searchParams.get("state")}&code=test`), start.cookie);
    expect(result.next).toBe("/feed");
    expect(mocks.account.findUnique).toHaveBeenCalledWith({ where: { providerId_accountId: { providerId: "keycloak", accountId: "subject" } } });
    expect(mocks.user.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "existing-user" } }));
    expect(mocks.session.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "existing-user", token: expect.not.stringContaining(result.token) }) }));
    expect(mocks.user.create).not.toHaveBeenCalled();
    expect(mocks.grant).toHaveBeenCalledWith(expect.anything(), expect.any(URL), expect.objectContaining({ expectedState: start.url.searchParams.get("state"), expectedNonce: "test-nonce", pkceCodeVerifier: "test-verifier" }));
  });
  test("creates a linked user and attaches pending blocks", async () => {
    mocks.account.findUnique.mockResolvedValue(null);
    const start = await beginSignIn("/");
    await completeSignIn(new Request("http://localhost:3000/api/auth/callback"), start.cookie);
    expect(mocks.account.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "new-user", accountId: "subject" }) }));
    expect(mocks.block.updateMany).toHaveBeenCalled();
  });
  test("rejects tampered flow cookies and preserves Keycloak's unverified status", async () => {
    const start = await beginSignIn("/");
    await expect(completeSignIn(new Request("http://localhost:3000"), `${start.cookie}x`)).rejects.toMatchObject({ stage: "flow_cookie" });
    mocks.grant.mockResolvedValue({ claims: () => ({ sub: "subject", email: "student@cmu.edu", email_verified: false, preferred_username: "student" }) });
    await completeSignIn(new Request("http://localhost:3000"), start.cookie);
    expect(mocks.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ emailVerified: false }) }));
  });
  test("records unverified status for a new user", async () => {
    mocks.account.findUnique.mockResolvedValue(null);
    mocks.grant.mockResolvedValue({ claims: () => ({ sub: "subject", email: "student@cmu.edu", email_verified: false, preferred_username: "student" }) });
    const start = await beginSignIn("/");
    await completeSignIn(new Request("http://localhost:3000"), start.cookie);
    expect(mocks.user.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ emailVerified: false }) }));
  });
  test("reports the failing stage without exposing provider errors", async () => {
    const start = await beginSignIn("/");
    mocks.grant.mockRejectedValueOnce(new Error("sensitive provider detail"));
    const failure = await completeSignIn(new Request("http://localhost:3000"), start.cookie).catch((error: unknown) => error);
    expect(failure).toMatchObject({ stage: "token_exchange", message: "OIDC sign-in failed" });
    expect(JSON.stringify(failure)).not.toContain("sensitive provider detail");
    mocks.account.findUnique.mockRejectedValueOnce(new Error("sensitive database detail"));
    await expect(completeSignIn(new Request("http://localhost:3000"), start.cookie)).rejects.toMatchObject({ stage: "database", message: "OIDC sign-in failed" });
  });
  test("rejects an expired sign-in flow before exchanging a code", async () => {
    vi.useFakeTimers();
    try {
      const start = await beginSignIn("/");
      vi.advanceTimersByTime(11 * 60 * 1000);
      await expect(completeSignIn(new Request("http://localhost:3000"), start.cookie)).rejects.toMatchObject({ stage: "flow_cookie" });
      expect(mocks.grant).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
  test.each([undefined, "", "   "])("rejects an incomplete Andrew ID (%s) before changing users or sessions", async (username) => {
    mocks.grant.mockResolvedValue({ claims: () => ({ sub: "subject", email: "student@cmu.edu", preferred_username: username }) });
    const start = await beginSignIn("/");
    await expect(completeSignIn(new Request("http://localhost:3000"), start.cookie)).rejects.toMatchObject({ stage: "identity_missing" });
    expect(mocks.user.update).not.toHaveBeenCalled();
    expect(mocks.user.create).not.toHaveBeenCalled();
    expect(mocks.session.create).not.toHaveBeenCalled();
  });
  test.each([undefined, "", "   "])("does not replace an existing name when the claim is missing or blank (%s)", async (name) => {
    mocks.grant.mockResolvedValue({ claims: () => ({ sub: "subject", email: "student@cmu.edu", preferred_username: "student", name }) });
    const start = await beginSignIn("/");
    await completeSignIn(new Request("http://localhost:3000"), start.cookie);
    expect(mocks.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ name: undefined }) }));
  });
  test("restricts redirects to local paths", () => {
    expect(localPath("//evil.example")).toBe("/");
    expect(localPath("/\\evil.example")).toBe("/");
    expect(localPath("/feed?x=1")).toBe("/feed?x=1");
  });
  test("rejects missing and expired sessions", async () => {
    expect(await getSession(new Headers())).toBeNull();
    mocks.session.findUnique.mockResolvedValue({ expiresAt: new Date(0) });
    expect(await getSession(new Headers({ cookie: "study_session=token" }))).toBeNull();
  });
});
