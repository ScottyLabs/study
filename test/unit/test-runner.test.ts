import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function runAllTests(unitFails: boolean, ...args: string[]) {
  const directory = mkdtempSync(join(tmpdir(), "study-test-runner-"));
  temporaryDirectories.push(directory);
  const log = join(directory, "commands");
  writeFileSync(
    join(directory, "pnpm"),
    '#!/usr/bin/env bash\nprintf "%s\\0" "$@" >> "$TEST_COMMAND_LOG"\n' +
      'if [ "$2" = "test:unit" ] && [ "$FAIL_UNIT" = "1" ]; then exit 7; fi\n',
    { mode: 0o755 },
  );
  const result = spawnSync("bash", ["test/run-all-tests.sh", ...args], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${directory}:${process.env.PATH}`,
      TEST_COMMAND_LOG: log,
      FAIL_UNIT: unitFails ? "1" : "0",
    },
  });
  return { result, args: readFileSync(log, "utf8").split("\0").filter(Boolean) };
}

describe("test runner", () => {
  it("runs the suites in order and forwards test arguments", () => {
    const { result, args } = runAllTests(false, "--bail=1");

    expect(result.status).toBe(0);
    expect(args).toEqual([
      "run", "test:unit", "--bail=1",
      "run", "test:integration", "--bail=1",
    ]);
  });

  it("does not run integration tests after a unit failure", () => {
    const { result, args } = runAllTests(true);

    expect(result.status).not.toBe(0);
    expect(args).toEqual(["run", "test:unit"]);
    expect(result.stdout).toContain("Integration tests: SKIPPED");
  });

  it("rejects a mismatched Prisma engine before starting PostgreSQL", () => {
    const result = spawnSync("bash", ["test/run-postgres-integration.sh"], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, STUDYSTARTER_PRISMA_ENGINE_COMMIT: "wrong-commit" },
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("does not match the installed Prisma CLI");
  });
});
