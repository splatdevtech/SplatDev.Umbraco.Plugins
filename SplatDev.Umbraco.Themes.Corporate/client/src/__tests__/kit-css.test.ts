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
});
