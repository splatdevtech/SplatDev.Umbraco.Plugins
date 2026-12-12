import { describe, expect, it } from "vitest";
import { sdBaseStyles } from "../tokens";
import { SdNav, SdFooter, SdConsentBanner, SdButton, SdSection, SdMarquee, SdBeforeAfter, SdFaq, SdFaqItem, SdStoreBadges } from "../core";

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

describe.each([SdNav, SdFooter, SdConsentBanner, SdButton, SdSection, SdMarquee, SdBeforeAfter, SdFaq, SdFaqItem, SdStoreBadges])(
  "component styles: %o", (cls) => {
    const text = (cls as unknown as { elementStyles: { cssText: string }[] }).elementStyles.map((s) => s.cssText).join("\n");
    const names = new Set(text.match(/--sd-[a-z0-9-]+/g));
    it("uses only contract --sd- names", () => {
      expect([...names].filter((n) => !CONTRACT.includes(n))).toEqual([]);
    });
    it("gives every var(--sd-*) a fallback", () => {
      expect(text.match(/var\(--sd-[a-z0-9-]+\s*\)/g)).toBeNull();
    });
  });
