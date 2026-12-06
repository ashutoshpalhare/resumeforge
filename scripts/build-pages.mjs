import { spawnSync } from "node:child_process";
import { copyFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const vite = fileURLToPath(new URL("node_modules/vite/bin/vite.js", root));
const build = spawnSync(process.execPath, [vite, "build"], { cwd: fileURLToPath(root), stdio: "inherit" });
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);
await copyFile(new URL("dist/client/index.html", root), new URL("dist/client/404.html", root));
await writeFile(new URL("dist/client/.nojekyll", root), "");
console.info("GitHub Pages artifact ready in dist/client");
