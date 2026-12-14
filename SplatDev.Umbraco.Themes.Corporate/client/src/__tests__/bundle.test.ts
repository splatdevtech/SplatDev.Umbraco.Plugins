import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { rules } from "./helpers";

// Runs against the built output: `npx vite build` must come first.
const dist = resolve(__dirname, "../../../App_Plugins/ThemesCorporate/dist");
const read = (f: string) => (existsSync(resolve(dist, f)) ? readFileSync(resolve(dist, f), "utf8") : "");
const js = read("corporate.js");
const css = read("corporate.css");

describe("built bundle", () => {
  it("has exactly corporate.js and corporate.css (run vite build first)", () => {
    expect(existsSync(dist) ? readdirSync(dist).sort() : []).toEqual(["corporate.css", "corporate.js"]);
  });

  it("imports core and lit by absolute URL only", () => {
    expect(js).toContain('"/App_Plugins/ThemesBase/dist/core.js"');
    expect(js).toContain('"/App_Plugins/ThemesBase/dist/lit.js"');
    expect(js).not.toMatch(/(from|import)\s*["']lit(\/[^"']*)?["']/);
    expect(js).not.toContain("@splatdev/themes-core");
    // Every static import is one of the two URLs.
    const specifiers = [...js.matchAll(/(?:from|import)\s*["']([^"']+)["']/g)].map((m) => m[1]);
    expect(new Set(specifiers)).toEqual(new Set(["/App_Plugins/ThemesBase/dist/core.js", "/App_Plugins/ThemesBase/dist/lit.js"]));
  });

  it.each(["litElementVersions", "reactiveElementVersions", "litHtmlVersions"])("inlines no Lit runtime (%s)", (m) => {
    expect(js).not.toContain(m);
  });

  it("no component sets --sd-* on :host", () => {
    expect(js).not.toMatch(/:host[^{}]*\{[^{}]*--sd-[a-z0-9-]+\s*:/);
    // Nor anywhere else in a shadow root: the bundle declares no token at all.
    expect(js).not.toMatch(/--sd-[a-z0-9-]+\s*:/);
  });

  it("corporate.css declares tokens on :where(:root) only", () => {
    const declaring = rules(css).filter((r) => /--sd-[a-z0-9-]+\s*:/.test(r.body));
    expect(declaring.length).toBeGreaterThan(0);
    for (const r of declaring) expect(r.selector).toBe(":where(:root)");
    expect(css).toMatch(/^@import\s*(url\()?["']?https:\/\/fonts\.googleapis\.com/);
  });
});
