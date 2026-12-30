import { NextResponse } from "next/server";
import { env } from "~/env";
import { endSession, SESSION_COOKIE } from "~/lib/oidc-auth";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(env.SERVER_URL).origin) return new Response(null, { status: 403 });
  await endSession(request.headers);
  const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  response.cookies.delete({ name: SESSION_COOKIE, path: "/" });
  return response;
}
