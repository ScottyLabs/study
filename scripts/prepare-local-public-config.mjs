import { mkdir, writeFile } from "node:fs/promises";

await mkdir("public/_kennel", { recursive: true });
try {
  await writeFile("public/_kennel/env.local.json", "{}\n", { flag: "wx" });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}
