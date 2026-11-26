import { spawnSync } from "node:child_process";
import { copyFile } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = process.cwd();
const viteCli = resolve(projectRoot, "node_modules/vite/bin/vite.js");
const build = spawnSync(process.execPath, [viteCli, "build"], {
  cwd: projectRoot,
  env: { ...process.env, RESUMEFORGE_STATIC_BUILD: "true" },
  stdio: "inherit",
});

if (build.error) {
  console.error("Unable to start the static production build:", build.error);
  process.exit(1);
}
if (build.status !== 0) process.exit(build.status ?? 1);

const clientOutput = resolve(projectRoot, "dist/client");
await copyFile(resolve(clientOutput, "index.html"), resolve(clientOutput, "404.html"));
console.info("GitHub Pages fallback written to dist/client/404.html");