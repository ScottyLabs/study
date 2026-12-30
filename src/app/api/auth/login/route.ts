import { NextResponse } from "next/server";
import { beginSignIn, FLOW_COOKIE, FLOW_MAX_AGE, secureCookies } from "~/lib/oidc-auth";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const { url, cookie } = await beginSignIn(new URL(request.url).searchParams.get("next"));
    const response = NextResponse.redirect(url);
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(FLOW_COOKIE, cookie, { httpOnly: true, secure: secureCookies, sameSite: "lax", path: "/api/auth", maxAge: FLOW_MAX_AGE });
    return response;
  } catch {
    return new Response("Unable to start sign-in", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
