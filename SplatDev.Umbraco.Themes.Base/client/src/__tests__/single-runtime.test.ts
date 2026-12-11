import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Runs against the built output: `npx vite build` must come first.
const dist = resolve(__dirname, "../../../App_Plugins/ThemesBase/dist");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

// Each is a `globalThis.<name>` registration string literal in the module that defines
// the runtime (lit-element, reactive-element, lit-html). Property-name literals survive
// minification, and each appears in exactly one module, so a second copy of Lit would
// show up as a second file containing it.
const MARKERS = ["litElementVersions", "reactiveElementVersions", "litHtmlVersions"];

describe("one Lit runtime", () => {
  const files = existsSync(dist) ? walk(dist).filter((f) => f.endsWith(".js")) : [];
  const text = new Map(files.map((f) => [relative(dist, f), readFileSync(f, "utf8")]));

  it("has a built dist (run vite build first)", () => {
    expect(text.has("core.js")).toBe(true);
    expect(text.has("lit.js")).toBe(true);
  });

  it.each(MARKERS)("exactly one dist file contains %s", (marker) => {
    const owners = [...text].filter(([, s]) => s.includes(marker)).map(([f]) => f);
    expect(owners).toHaveLength(1);
    expect(owners[0]).toMatch(/^chunks\//);
  });

  it.each(["core.js", "lit.js"])("%s inlines no part of the runtime", (entry) => {
    for (const m of MARKERS) expect(text.get(entry)).not.toContain(m);
  });

  it("both entries still load the shared chunk (static or side-effect import)", () => {
    for (const entry of ["core.js", "lit.js"]) {
      expect(text.get(entry)).toMatch(/["']\.\/chunks\/[^"']+["']/);
    }
  });
});
