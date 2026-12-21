import { describe, expect, it, vi } from "vitest";

// A plain stand-in for the core: re-importing the real one would re-run Base's own
// @customElement calls, which is Base's concern, not the kit's.
vi.mock("@splatdev/themes-core", async () => {
  const { css } = await import("lit");
  class GqlController {
    status = "idle";
    constructor(host: { addController(c: unknown): void }) { host.addController(this); }
    hostConnected() {}
    hostDisconnected() {}
  }
  return {
    gql: vi.fn(), GqlController, CASE_STUDIES: "q", ARTICLES: "q", sdBaseStyles: css``,
    readConfig: () => ({ endpoint: "/graphql", culture: "" }),
  };
});

const TAGS = ["corp-hero", "corp-card", "corp-stats", "corp-quote", "corp-cta", "corp-work", "corp-insights"];

describe("every element is defined once", () => {
  it("importing the entry a second time neither throws nor redefines", async () => {
    await import("../corporate");
    const first = TAGS.map((t) => customElements.get(t));
    expect(first.every(Boolean)).toBe(true);

    vi.resetModules();
    await expect(import("../corporate")).resolves.toBeDefined();
    expect(TAGS.map((t) => customElements.get(t))).toEqual(first);
  });
});
