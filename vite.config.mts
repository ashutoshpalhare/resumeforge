import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const repo = process.env.GITHUB_REPOSITORY?.split("/")[1];
const inferred = repo && !repo.endsWith(".github.io") ? `/${repo}/` : "/";
const requested = (process.env.RESUMEFORGE_BASE_PATH ?? inferred).trim().replace(/^\/+|\/+$/g, "");

export default defineConfig({
  base: requested ? `/${requested}/` : "/",
  plugins: [react()],
  build: {
    outDir: "dist/client", emptyOutDir: true,
    rollupOptions: { output: { manualChunks(id) {
      if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react-runtime";
      if (/\/node_modules\/(@tiptap\/|prosemirror-|orderedmap\/|rope-sequence\/|linkifyjs\/)/.test(id)) return "document-editor";
    } } },
  },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
