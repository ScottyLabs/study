import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import * as oidc from "openid-client";
import { z } from "zod";
import { env } from "~/env";
import { db } from "~/server/db";

export const SESSION_COOKIE = "study_session";
export const FLOW_COOKIE = "study_oidc_flow";
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60;
export const SESSION_RENEW_INTERVAL = 24 * 60 * 60;
export const FLOW_MAX_AGE = 10 * 60;
export const secureCookies = new URL(env.SERVER_URL).protocol === "https:";
const secret = new TextEncoder().encode(env.AUTH_SECRET);
const flowSchema = z.object({ state: z.string(), verifier: z.string(), nonce: z.string(), next: z.string() });
type SignInFailureStage = "flow_cookie" | "token_exchange" | "identity_missing" | "database";
export class SignInFailure extends Error {
  constructor(public readonly stage: SignInFailureStage) {
    super("OIDC sign-in failed");
  }
}
let configuration: Promise<oidc.Configuration> | undefined;
function oidcConfiguration() {
  configuration ??= oidc.discovery(new URL(env.AUTH_ISSUER), env.AUTH_CLIENT_ID, env.AUTH_CLIENT_SECRET).catch((error: unknown) => {
    configuration = undefined;
    throw error;
  });
  return configuration;
}
function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function readCookie(header: string | null, name: string) {
  const entry = header?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : null;
}
export function localPath(path: string | null) {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
  const url = new URL(path, env.SERVER_URL);
  return url.origin === new URL(env.SERVER_URL).origin ? `${url.pathname}${url.search}${url.hash}` : "/";
}
export async function beginSignIn(next: string | null) {
  const config = await oidcConfiguration();
  const verifier = oidc.randomPKCECodeVerifier();
  const nonce = oidc.randomNonce();
  const state = Buffer.from(JSON.stringify({ return_to: new URL("/api/auth/callback", env.SERVER_URL).href, csrf: oidc.randomState() })).toString("base64url");
  const url = oidc.buildAuthorizationUrl(config, { redirect_uri: env.OAUTH_RELAY_URL, scope: "openid email profile", state, nonce, code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: "S256" });
  const cookie = await new SignJWT({ state, verifier, nonce, next: localPath(next) }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${FLOW_MAX_AGE}s`).sign(secret);
  return { url, cookie };
}
export async function completeSignIn(request: Request, cookie: string | null) {
  let flow: z.infer<typeof flowSchema>;
  try {
    if (!cookie) throw new Error("Missing sign-in flow");
    const { payload } = await jwtVerify(cookie, secret, { algorithms: ["HS256"] });
    flow = flowSchema.parse(payload);
  } catch {
    throw new SignInFailure("flow_cookie");
  }
  const callback = new URL(env.OAUTH_RELAY_URL);
  callback.search = new URL(request.url).search;
  let tokens: Awaited<ReturnType<typeof oidc.authorizationCodeGrant>>;
  try {
    tokens = await oidc.authorizationCodeGrant(await oidcConfiguration(), callback, { pkceCodeVerifier: flow.verifier, expectedState: flow.state, expectedNonce: flow.nonce });
  } catch {
    throw new SignInFailure("token_exchange");
  }
  const claims = tokens.claims();
  if (
    !claims?.sub ||
    typeof claims.email !== "string" ||
    !claims.email ||
    typeof claims.preferred_username !== "string" ||
    !claims.preferred_username.trim()
  ) throw new SignInFailure("identity_missing");
  const email = claims.email;
  const emailVerified = claims.email_verified === true;
  const name = typeof claims.name === "string" && claims.name.trim() ? claims.name : undefined;
  const andrewID = claims.preferred_username;
  const token = randomBytes(32).toString("base64url");
  try {
    await db.$transaction(async (tx) => {
      const account = await tx.account.findUnique({ where: { providerId_accountId: { providerId: "keycloak", accountId: claims.sub } } });
      let userId: string;
      if (account) {
        userId = account.userId;
        // Lock the row while comparing the ID and invalidating eligibility, so
        // concurrent sign-ins cannot leave a result attached to the wrong ID.
        const user = await tx.user.update({
          where: { id: userId },
          data: { email, name, emailVerified },
          select: { andrewID: true },
        });
        if (user.andrewID !== andrewID) {
          await tx.user.update({
            where: { id: userId },
            data: { andrewID, directoryEligibility: "UNCHECKED", directoryCheckedAt: null, directoryCheckExpiresAt: null },
          });
        }
      } else {
        const user = await tx.user.create({ data: { id: randomUUID(), email, name: name ?? email, andrewID, emailVerified } });
        userId = user.id;
        await tx.account.create({ data: { id: randomUUID(), accountId: claims.sub, providerId: "keycloak", userId } });
        await tx.block.updateMany({ where: { blockedEmail: email, blockedId: null }, data: { blockedId: userId } });
      }
      await tx.session.create({ data: { id: randomUUID(), token: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_MAX_AGE * 1000), userAgent: request.headers.get("user-agent") } });
    });
  } catch {
    throw new SignInFailure("database");
  }
  return { token, next: localPath(flow.next) };
}
export async function getSession(requestHeaders: Headers) {
  const token = readCookie(requestHeaders.get("cookie"), SESSION_COOKIE);
  if (!token) return null;
  const session = await db.session.findUnique({ where: { token: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt <= new Date()) return null;
  return { session: { id: session.id, expiresAt: session.expiresAt }, user: session.user };
}
/** Renew only a valid session, at most once per day, without reviving a logout. */
export async function renewSession(requestHeaders: Headers) {
  const token = readCookie(requestHeaders.get("cookie"), SESSION_COOKIE);
  if (!token) return null;
  const now = new Date();
  const session = await db.session.findUnique({ where: { token: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt <= now) return null;
  let renewed = false;
  if (session.expiresAt.getTime() <= now.getTime() + (SESSION_MAX_AGE - SESSION_RENEW_INTERVAL) * 1000) {
    const result = await db.session.updateMany({
      where: { id: session.id, token: hashToken(token), expiresAt: { gt: now, lte: session.expiresAt } },
      data: { expiresAt: new Date(now.getTime() + SESSION_MAX_AGE * 1000) },
    });
    renewed = result.count === 1;
    if (!renewed) {
      // The session may have been signed out or renewed concurrently.
      const current = await getSession(requestHeaders);
      if (!current) return null;
    }
  }
  return { user: session.user, token, renewed };
}
export async function endSession(requestHeaders: Headers) {
  const token = readCookie(requestHeaders.get("cookie"), SESSION_COOKIE);
  if (token) await db.session.deleteMany({ where: { token: hashToken(token) } });
}
