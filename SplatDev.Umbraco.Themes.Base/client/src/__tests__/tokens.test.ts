import { describe, expect, it } from "vitest";
import { sdBaseStyles } from "../tokens";

const CONTRACT = [
  "--sd-color-primary", "--sd-color-accent", "--sd-color-ink", "--sd-color-surface", "--sd-color-muted",
  "--sd-font-display", "--sd-font-body", "--sd-radius",
  ...Array.from({ length: 8 }, (_, i) => `--sd-space-${i + 1}`),
];

describe("sdBaseStyles", () => {
  const css = sdBaseStyles.cssText;
  const used = new Set(css.match(/--sd-[a-z0-9-]+/g));

  it.each(["--sd-color-primary", "--sd-color-accent", "--sd-color-ink", "--sd-color-surface", "--sd-color-muted", "--sd-font-display", "--sd-font-body"])(
    "references %s", (t) => expect(used.has(t)).toBe(true));

  it("uses no --sd- name outside the contract", () => {
    expect([...used].filter((n) => !CONTRACT.includes(n))).toEqual([]);
  });
});
