// @vitest-environment node

import { afterAll, expect, test } from "vitest";
import { db } from "~/server/db";
import { disconnectTestDatabase } from "./database";

const socketDir = process.env.TEST_POSTGRES_SOCKET_DIR;
const temporaryDatabaseTest = socketDir ? test : test.skip;

afterAll(disconnectTestDatabase);

temporaryDatabaseTest("the temporary database is private to its Unix socket", async () => {
  expect(new URL(process.env.DATABASE_URL_TEST!).searchParams.get("host")).toBe(socketDir);

  const [connection] = await db.$queryRaw<Array<{ address: string | null }>>`
    SELECT inet_server_addr()::text AS address
  `;
  const [settings] = await db.$queryRaw<Array<{ listen_addresses: string }>>`
    SHOW listen_addresses
  `;

  expect(connection?.address).toBeNull();
  expect(settings?.listen_addresses).toBe("");
});
