// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const staticHostingBuild = process.env["RESUMEFORGE_STATIC_BUILD"] === "true";
const repositoryName = process.env["GITHUB_REPOSITORY"]?.split("/")[1];
const githubPagesBase = repositoryName && !repositoryName.endsWith(".github.io")
  ? `/${repositoryName}/`
  : "/";
const requestedBase = process.env["RESUMEFORGE_BASE_PATH"] ?? githubPagesBase;
const normalizedBase = requestedBase.trim().replace(/^\/+|\/+$/g, "");
const publicBase = staticHostingBuild && normalizedBase ? `/${normalizedBase}/` : "/";
const routerBasepath = publicBase === "/" ? undefined : publicBase.slice(0, -1);

export default defineConfig({
  vite: {
    base: publicBase,
  },
  tanstackStart: {
    server: { entry: "server" },
    ...(routerBasepath ? { router: { basepath: routerBasepath } } : {}),
    pages: [{ path: "/" }],
    prerender: {
      enabled: true,
      autoStaticPathsDiscovery: false,
      crawlLinks: false,
      failOnError: true,
    },
  },
  ...(staticHostingBuild ? { nitro: false } : {}),
});
