import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Runs against the built output: `npx vite build` must come first.
const dist = resolve(__dirname, "../../../App_Plugins/ThemesBase/dist");
const read = (f: string) => readFileSync(resolve(dist, f), "utf8");
const chunkImports = (src: string) =>
  [...src.matchAll(/from\s*["'](\.\/chunks\/[^"']+)["']/g)].map((m) => m[1]);

// lit-element's module-level `globalThis.litElementVersions` registration. It is a
// property-name string literal, so minification cannot rename it, and it sits in the
// same module as the LitElement class: it appears only where that class is defined.
const LIT_ELEMENT_MARKER = "litElementVersions";

describe("one Lit runtime", () => {
  it("has a built dist (run vite build first)", () => {
    expect(existsSync(resolve(dist, "core.js"))).toBe(true);
    expect(existsSync(resolve(dist, "lit.js"))).toBe(true);
  });

  it("core.js and lit.js import the same shared chunk", () => {
    const core = chunkImports(read("core.js"));
    const lit = chunkImports(read("lit.js"));
    expect(core.length).toBeGreaterThan(0);
    expect(lit.length).toBeGreaterThan(0);
    expect(core.filter((c) => lit.includes(c)).length).toBeGreaterThan(0);
  });

  it("neither entry inlines the LitElement class; only the chunk defines it", () => {
    expect(read("core.js")).not.toContain(LIT_ELEMENT_MARKER);
    expect(read("lit.js")).not.toContain(LIT_ELEMENT_MARKER);
    const shared = chunkImports(read("lit.js")).map((c) => read(c));
    expect(shared.some((s) => s.includes(LIT_ELEMENT_MARKER))).toBe(true);
  });
});
