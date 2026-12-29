import { spawn, spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    for (const suffix of ["package/share/study/.next/server/route-cache", "package/share/study/.next/server", "package/share/study/.next/cache", "package/share/study/.next", "package/share/study"]) {
      try { chmodSync(join(directory, suffix), 0o755); } catch { /* May not exist. */ }
    }
    rmSync(directory, { recursive: true, force: true });
  }
});

function runPackagedServer(source: string) {
  const directory = mkdtempSync(join(tmpdir(), "study-packaged-test-"));
  temporaryDirectories.push(directory);
  const packageDirectory = join(directory, "package");
  const app = join(packageDirectory, "share", "study");
  const runtime = join(directory, "runtime");
  mkdirSync(join(app, ".next", "server", "route-cache"), { recursive: true });
  mkdirSync(join(app, ".next", "cache"));
  mkdirSync(runtime);
  writeFileSync(join(app, "server.js"), source);
  writeFileSync(join(app, ".next", "build-manifest.json"), "immutable fixture");
  writeFileSync(join(app, ".next", "cache", "old"), "old cache");
  writeFileSync(join(app, ".next", "server", "route-cache", "seed"), "seed data", { mode: 0o444 });
  chmodSync(join(app, ".next", "server", "route-cache"), 0o555);
  chmodSync(join(app, ".next", "server"), 0o555);
  chmodSync(join(app, ".next", "cache"), 0o555);
  chmodSync(join(app, ".next"), 0o555);
  chmodSync(app, 0o555);
  const result = spawnSync("bash", ["scripts/run-packaged-server.sh", packageDirectory, process.execPath], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, TMPDIR: runtime },
  });
  return { result, runtime, app };
}

describe("packaged server runtime", () => {
  it("uses a writable runtime, retains package files, and cleans up after exit", () => {
    const { result, runtime, app } = runPackagedServer(`
      const fs = require('node:fs');
      const path = require('node:path');
      const next = path.join(__dirname, '.next');
      if (fs.readFileSync(path.join(next, 'build-manifest.json'), 'utf8') !== 'immutable fixture') process.exit(20);
      if (fs.existsSync(path.join(next, 'cache', 'old'))) process.exit(21);
      fs.writeFileSync(path.join(next, 'cache', 'probe'), 'writable');
      const seed = path.join(next, 'server', 'route-cache', 'seed');
      if (fs.lstatSync(seed).isSymbolicLink() || fs.readFileSync(seed, 'utf8') !== 'seed data') process.exit(22);
      fs.writeFileSync(seed, 'updated');
      console.log(fs.lstatSync(path.join(next, 'build-manifest.json')).isSymbolicLink());
    `);
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("true");
    expect(readdirSync(runtime)).toEqual([]);
    expect(readFileSync(join(app, ".next", "build-manifest.json"), "utf8")).toBe("immutable fixture");
    expect(readFileSync(join(app, ".next", "cache", "old"), "utf8")).toBe("old cache");
    expect(readFileSync(join(app, ".next", "server", "route-cache", "seed"), "utf8")).toBe("seed data");
  });

  it("forwards termination and cleans up the runtime", async () => {
    const directory = mkdtempSync(join(tmpdir(), "study-packaged-signal-"));
    temporaryDirectories.push(directory);
    const packageDirectory = join(directory, "package");
    const app = join(packageDirectory, "share", "study");
    const runtime = join(directory, "runtime");
    mkdirSync(app, { recursive: true });
    mkdirSync(runtime);
    writeFileSync(join(app, "server.js"), `
      process.on('SIGTERM', () => { console.log('terminated'); process.exit(0); });
      console.log('ready');
      setInterval(() => {}, 1000);
    `);
    const child = spawn("bash", ["scripts/run-packaged-server.sh", packageDirectory, process.execPath], {
      cwd: root,
      env: { ...process.env, TMPDIR: runtime },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let sentSignal = false;
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      if (!sentSignal && output.includes("ready")) {
        sentSignal = true;
        child.kill("SIGTERM");
      }
    });
    const status = await new Promise<number | null>((resolveExit, reject) => {
      child.once("error", reject);
      child.once("close", resolveExit);
    });
    expect(status).toBe(143);
    expect(output).toContain("terminated");
    expect(readdirSync(runtime)).toEqual([]);
  });

  it("propagates server failures and cleans up the runtime", () => {
    const { result, runtime } = runPackagedServer("process.exit(7)");
    expect(result.status).toBe(7);
    expect(readdirSync(runtime)).toEqual([]);
  });
});
