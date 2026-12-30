import { NextResponse } from "next/server";
import { renewSession, secureCookies, SESSION_COOKIE, SESSION_MAX_AGE } from "~/lib/oidc-auth";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const session = await renewSession(request.headers);
  const user = session?.user;
  const response = NextResponse.json({ user: user ? { id: user.id, name: user.name, email: user.email, image: user.image, andrewID: user.andrewID } : null }, { headers: { "Cache-Control": "no-store" } });
  if (session?.renewed) response.cookies.set(SESSION_COOKIE, session.token, { httpOnly: true, secure: secureCookies, sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE });
  return response;
}
