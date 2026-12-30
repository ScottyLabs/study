// @vitest-environment node
import { afterAll, beforeEach, expect, test, vi } from "vitest";
const oidcMocks = vi.hoisted(() => ({ grant: vi.fn() }));
const directoryMocks = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("~/server/eligibility/directory", () => ({ checkDirectoryEligibility: directoryMocks.lookup }));
vi.mock("~/env", () => ({ env: { SERVER_URL: "http://localhost:3000", OAUTH_RELAY_URL: "http://localhost:8090/oauth2/callback", AUTH_ISSUER: "https://idp.example/realm", AUTH_CLIENT_ID: "study", AUTH_CLIENT_SECRET: "secret", AUTH_SECRET: "test-secret-for-oidc-flow-protection", PRISMA_QUERY_LOG: false, NODE_ENV: "test" } }));
vi.mock("openid-client", () => ({
  discovery: vi.fn(async () => ({})), randomPKCECodeVerifier: () => "verifier", randomNonce: () => "nonce", randomState: () => "state", calculatePKCECodeChallenge: async () => "challenge",
  buildAuthorizationUrl: () => new URL("https://idp.example/authorize"), authorizationCodeGrant: oidcMocks.grant,
}));
import { db } from "~/server/db";
import { beginSignIn, completeSignIn, endSession, getSession, renewSession, SESSION_MAX_AGE } from "~/lib/oidc-auth";
import { getUserEligibility } from "~/server/eligibility/service";
import { resetTestDatabase, disconnectTestDatabase } from "./database";
import { createTestUser, createTestGroup } from "./factories";

beforeEach(async () => {
  await resetTestDatabase();
  oidcMocks.grant.mockResolvedValue({ claims: () => ({ sub: "keycloak-subject", email: "student@cmu.edu", email_verified: true, name: "Student", preferred_username: "student" }) });
});
afterAll(disconnectTestDatabase);

test("existing account signs in without losing user data, then signs out", async () => {
  oidcMocks.grant.mockResolvedValue({ claims: () => ({ sub: "keycloak-subject", email: "student@cmu.edu", email_verified: false, name: "Student", preferred_username: "student" }) });
  const user = await createTestUser({ id: "existing-user", email: "student@cmu.edu" });
  const group = await createTestGroup({ ownerId: user.id });
  await db.account.create({ data: { id: "account", accountId: "keycloak-subject", providerId: "keycloak", userId: user.id } });
  await db.session.create({ data: { id: "old-session", token: "old-token", userId: user.id, expiresAt: new Date(Date.now() + 60_000) } });
  const flow = await beginSignIn("/feed");
  const { token } = await completeSignIn(new Request("http://localhost:3000/api/auth/callback?code=sample"), flow.cookie);
  const headers = new Headers({ cookie: `study_session=${token}` });
  expect((await getSession(headers))?.user.id).toBe(user.id);
  expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerified).toBe(false);
  expect(await db.groupMembership.findUnique({ where: { groupId_userId: { groupId: group.id, userId: user.id } } })).not.toBeNull();
  expect(await db.user.count()).toBe(1);
  expect(await db.account.count()).toBe(1);
  expect(await db.session.findUnique({ where: { id: "old-session" } })).not.toBeNull();
  await endSession(headers);
  expect(await getSession(headers)).toBeNull();
});

test("existing email without a linked account is not silently taken over", async () => {
  oidcMocks.grant.mockResolvedValue({ claims: () => ({ sub: "keycloak-subject", email: "student@cmu.edu", email_verified: false, preferred_username: "student" }) });
  await createTestUser({ id: "existing-user", email: "student@cmu.edu" });
  const flow = await beginSignIn("/");
  await expect(completeSignIn(new Request("http://localhost:3000/api/auth/callback"), flow.cookie)).rejects.toThrow();
  expect(await db.user.count()).toBe(1);
  expect(await db.session.count()).toBe(0);
});

test("an active session renews after a day, but an expired or signed-out session cannot renew", async () => {
  const user = await createTestUser({ id: "existing-user", email: "student@cmu.edu" });
  await db.account.create({ data: { id: "account", accountId: "keycloak-subject", providerId: "keycloak", userId: user.id } });
  const flow = await beginSignIn("/");
  const { token } = await completeSignIn(new Request("http://localhost:3000/api/auth/callback"), flow.cookie);
  const headers = new Headers({ cookie: `study_session=${token}` });
  expect((await renewSession(headers))?.renewed).toBe(false);
  await db.session.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) } });
  expect((await renewSession(headers))?.renewed).toBe(true);
  const renewed = await db.session.findFirstOrThrow({ where: { userId: user.id } });
  expect(renewed.expiresAt.getTime()).toBeGreaterThan(Date.now() + (SESSION_MAX_AGE - 60) * 1000);
  await db.session.update({ where: { id: renewed.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  expect(await renewSession(headers)).toBeNull();
  await endSession(headers);
  expect(await renewSession(headers)).toBeNull();
});

test("missing display name preserves the profile and an unchanged ID keeps its cache", async () => {
  await createTestUser({ id: "student", email: "student@cmu.edu", name: "Existing Name" });
  await db.account.create({ data: { id: "account", accountId: "keycloak-subject", providerId: "keycloak", userId: "student" } });
  oidcMocks.grant.mockResolvedValue({ claims: () => ({ sub: "keycloak-subject", email: "student@cmu.edu", preferred_username: "student", name: "  " }) });
  const flow = await beginSignIn("/");
  await completeSignIn(new Request("http://localhost:3000/api/auth/callback"), flow.cookie);
  const user = await db.user.findUniqueOrThrow({ where: { id: "student" } });
  expect(user.name).toBe("Existing Name");
  expect(user.directoryEligibility).toBe("ELIGIBLE");
  expect(user.directoryCheckExpiresAt).not.toBeNull();
});

test("an ID change invalidates the cache and discards a directory lookup already in progress", async () => {
  await createTestUser({ id: "old-id", email: "student@cmu.edu", eligibility: "UNCHECKED" });
  await db.account.create({ data: { id: "account", accountId: "keycloak-subject", providerId: "keycloak", userId: "old-id" } });
  let startLookup!: () => void;
  let finishLookup!: (value: "ELIGIBLE") => void;
  const started = new Promise<void>((resolve) => { startLookup = resolve; });
  directoryMocks.lookup.mockImplementationOnce(() => {
    startLookup();
    return new Promise<"ELIGIBLE">((resolve) => { finishLookup = resolve; });
  });
  const pending = getUserEligibility("old-id", "old-id");
  await started;
  const flow = await beginSignIn("/");
  await completeSignIn(new Request("http://localhost:3000/api/auth/callback"), flow.cookie);
  finishLookup("ELIGIBLE");
  expect(await pending).toBe("UNAVAILABLE");
  const user = await db.user.findUniqueOrThrow({ where: { id: "old-id" } });
  expect(user.andrewID).toBe("student");
  expect(user.directoryEligibility).toBe("UNCHECKED");
  expect(user.directoryCheckedAt).toBeNull();
  expect(user.directoryCheckExpiresAt).toBeNull();
});
