import "server-only";

import type { DirectoryEligibility } from "@prisma/client";

import { env } from "~/env";
import { db } from "~/server/db";
import { checkDirectoryEligibility } from "~/server/eligibility/directory";

const DIRECTORY_CHECK_TTL_MS = 24 * 60 * 60 * 1000;
const DIRECTORY_UNAVAILABLE_TTL_MS = 1 * 60 * 1000;

export type UserEligibility = "ELIGIBLE" | "INELIGIBLE" | "UNAVAILABLE";

function isCachedEligibility(
  eligibility: DirectoryEligibility,
  expiresAt: Date | null,
  now: Date,
) {
  return eligibility !== "UNCHECKED" && Boolean(expiresAt && expiresAt > now);
}

export async function getUserEligibility(
  userId: string,
  andrewID: string | null | undefined,
): Promise<UserEligibility> {
  if (!andrewID) return "UNAVAILABLE";

  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      andrewID: true,
      directoryEligibility: true,
      directoryCheckExpiresAt: true,
    },
  });

  if (user?.andrewID !== andrewID) return "UNAVAILABLE";

  // An explicit local-development opt-in must never change cached eligibility.
  if (
    env.LOCAL_SKIP_DIRECTORY_CHECK &&
    env.NODE_ENV === "development" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(env.SERVER_URL).hostname)
  ) {
    return "ELIGIBLE";
  }

  const now = new Date();
  if (
    isCachedEligibility(
      user.directoryEligibility,
      user.directoryCheckExpiresAt,
      now,
    )
  ) {
    if (user.directoryEligibility === "ELIGIBLE") return "ELIGIBLE";
    if (user.directoryEligibility === "INELIGIBLE") return "INELIGIBLE";
    return "UNAVAILABLE";
  }

  const eligibility = await checkDirectoryEligibility(andrewID);
  const ttl =
    eligibility === "UNAVAILABLE"
      ? DIRECTORY_UNAVAILABLE_TTL_MS
      : DIRECTORY_CHECK_TTL_MS;

  const saved = await db.user.updateMany({
    where: { id: userId, andrewID },
    data: {
      directoryEligibility: eligibility,
      directoryCheckedAt: now,
      directoryCheckExpiresAt: new Date(now.getTime() + ttl),
    },
  });

  return saved.count === 1 ? eligibility : "UNAVAILABLE";
}
