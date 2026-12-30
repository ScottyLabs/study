import { NextResponse } from "next/server";
import { env } from "~/env";
import { completeSignIn, FLOW_COOKIE, readCookie, secureCookies, SESSION_COOKIE, SESSION_MAX_AGE, SignInFailure } from "~/lib/oidc-auth";
export const runtime = "nodejs";
export async function GET(request: Request) {
  let response: NextResponse;
  try {
    const { token, next } = await completeSignIn(request, readCookie(request.headers.get("cookie"), FLOW_COOKIE));
    response = NextResponse.redirect(new URL(next, env.SERVER_URL));
    response.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: secureCookies, sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE });
  } catch (error) {
    console.warn("OIDC sign-in callback failed", { stage: error instanceof SignInFailure ? error.stage : "unexpected" });
    response = NextResponse.redirect(new URL("/?error=sign_in", env.SERVER_URL));
  }
  response.cookies.delete({ name: FLOW_COOKIE, path: "/api/auth" });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
