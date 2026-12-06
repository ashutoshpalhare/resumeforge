import { createMemoryHistory, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { createPagesRouter } from "@/pages-router";

describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createPagesRouter("/", createMemoryHistory({ initialEntries: ["/"] }));
    expect(router.matchRoutes("/").at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches the home page under a GitHub Pages project path", () => {
    const router = createPagesRouter("/resumeforge", createMemoryHistory({ initialEntries: ["/resumeforge/"] }));
    expect(router.matchRoutes(router.latestLocation).at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
