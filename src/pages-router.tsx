import { createRootRoute, createRoute, createRouter, type RouterHistory } from "@tanstack/react-router";
import { ResumeForge } from "@/components/studio/Studio";

const root = createRootRoute({
  notFoundComponent: () => <main className="grid min-h-screen place-items-center bg-white"><section className="p-5"><h1 className="text-xl font-bold">Page not found</h1><p className="mt-2">Open the ResumeForge workspace from your project’s home page.</p><a className="mt-4 inline-block underline" href={new URL("./", document.baseURI).href}>Go to workspace</a></section></main>,
});
const home = createRoute({ getParentRoute: () => root, path: "/", component: ResumeForge });
export const pagesRouteTree = root.addChildren([home]);

export function createPagesRouter(basepath = "/", history?: RouterHistory) {
  return createRouter({ routeTree: pagesRouteTree, basepath, history, trailingSlash: "preserve" });
}
