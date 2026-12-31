// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

it("creates an empty local config once and preserves a developer's existing settings", async () => {
  const dir = await mkdtemp(join(tmpdir(), "study-local-config-"));
  const script = resolve("scripts/prepare-local-public-config.mjs");
  const config = join(dir, "public/_kennel/env.local.json");
  try {
    execFileSync(process.execPath, [script], { cwd: dir });
    expect(JSON.parse(await readFile(config, "utf8"))).toEqual({});
    await writeFile(config, '{"PUBLIC_POSTHOG_KEY":"test"}');
    execFileSync(process.execPath, [script], { cwd: dir });
    expect(JSON.parse(await readFile(config, "utf8"))).toEqual({ PUBLIC_POSTHOG_KEY: "test" });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
