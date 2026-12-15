import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { rules } from "./helpers";


const DEFAULTS: Record<string, string> = {
  "--sd-color-primary": "#8056D1",
  "--sd-color-accent": "#9d7be0",
  "--sd-color-ink": "#0a0a0a",
  "--sd-color-surface": "#ffffff",
  "--sd-color-muted": "#555555",
  "--sd-radius": "20px",
};

const source = readFileSync(resolve(__dirname, "../kit.css"), "utf8");

describe("kit.css", () => {
  it("declares tokens on :where(:root) only", () => {
    const declaring = rules(source).filter((r) => /--sd-[a-z0-9-]+\s*:/.test(r.body));
    expect(declaring.length).toBeGreaterThan(0);
    for (const r of declaring) expect(r.selector).toBe(":where(:root)");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(code.replace(/:where\(:root\)/g, "")).not.toMatch(/:root/);
  });

  it("declares the Corporate defaults", () => {
    const body = rules(source).filter((r) => r.selector === ":where(:root)").map((r) => r.body).join(";");
    for (const [name, value] of Object.entries(DEFAULTS)) {
      expect(body).toMatch(new RegExp(`${name}\\s*:\\s*${value}\\s*(;|$)`, "i"));
    }
    expect(body).toMatch(/--sd-font-display\s*:\s*"Zalando Sans"/);
    expect(body).toMatch(/--sd-font-body\s*:\s*"Zalando Sans"/);
  });

  it("self-hosts Zalando Sans and references no third-party host", () => {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(code).not.toMatch(/@import/);
    expect(code).not.toMatch(/https?:\/\//);
    const faces = code.match(/@font-face\s*\{[^}]*\}/g) ?? [];
    expect(faces.length).toBeGreaterThan(0);
    for (const f of faces) {
      expect(f).toMatch(/font-family:\s*"Zalando Sans"/);
      expect(f).toMatch(/font-display:\s*swap/);
      expect(f).toMatch(/src:\s*url\("\/App_Plugins\/ThemesCorporate\/dist\/fonts\/[a-z-]+\.woff2"\)\s*format\("woff2"\)/);
    }
  });

  it("styles the slotted action links, light DOM, at zero specificity", () => {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = rules(code).map((r) => r.selector.replace(/\s+/g, " "));
    for (const sel of [
      ':where(corp-hero, corp-cta) > a[slot="actions"]',
      ':where(corp-hero, corp-cta) > a[slot="actions"]:focus-visible',
      ':where(corp-hero) > a[slot="actions"]',
      ':where(corp-hero) > a[slot="actions"] ~ a[slot="actions"]',
      ':where(corp-cta) > a[slot="actions"]',
      ':where(sd-section) > a[slot="actions"]',
    ]) {
      expect(selectors).toContain(sel);
    }
    // Only token colours, each with a fallback.
    for (const r of rules(code).filter((r) => /a\[slot="actions"\]/.test(r.selector))) {
      for (const v of r.body.match(/var\([^)]*\)/g) ?? []) expect(v).toMatch(/^var\(--sd-[a-z0-9-]+,\s*\S/);
    }
  });

  it("action link colours reach 4.5:1 at the default tokens", () => {
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    const d = DEFAULTS;
    expect(ratio("#ffffff", d["--sd-color-primary"])).toBeGreaterThanOrEqual(4.5); // hero primary
    expect(ratio(d["--sd-color-surface"], d["--sd-color-ink"])).toBeGreaterThanOrEqual(4.5); // hero outline on ink; CTA button
    expect(ratio(d["--sd-color-primary"], d["--sd-color-surface"])).toBeGreaterThanOrEqual(4.5); // sd-section links
  });

  it("focus rings are a surface ring with an ink halo, 3:1 on every background they meet", () => {
    // The accent ring was ~1.7:1 against the primary buttons and the CTA's primary panel. A
    // two-tone ring always has one tone at 3:1 or more next to whatever is behind it.
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
    const focus = rules(code).filter((r) => /a\[slot="actions"\]:focus-visible/.test(r.selector));
    expect(focus.length).toBe(2);
    for (const r of focus) {
      expect(r.body).not.toMatch(/--sd-color-accent/);
      expect(r.body).toMatch(/outline:\s*2px solid var\(--sd-color-surface,\s*#ffffff\)/);
      expect(r.body).toMatch(/box-shadow:\s*0 0 0 6px var\(--sd-color-ink,\s*#0a0a0a\)/);
    }
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    const d = DEFAULTS;
    const ring = [d["--sd-color-surface"], d["--sd-color-ink"]];
    // Primary button and CTA panel, white CTA button and page, ink hero.
    for (const behind of [d["--sd-color-primary"], d["--sd-color-surface"], d["--sd-color-ink"]]) {
      expect(Math.max(...ring.map((tone) => ratio(tone, behind)))).toBeGreaterThanOrEqual(3);
    }
    expect(ratio(d["--sd-color-ink"], d["--sd-color-primary"])).toBeGreaterThanOrEqual(3); // halo on primary
  });
});
