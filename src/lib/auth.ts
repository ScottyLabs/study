import { headers } from "next/headers";
import { getSession } from "~/lib/oidc-auth";

// Shared adapter for server components, Hono middleware, and Calendar callbacks.
export const auth = { api: { getSession: ({ headers: requestHeaders }: { headers: Headers }) => getSession(requestHeaders) } };
export async function requireServerSession() {
  return getSession(await headers());
}
