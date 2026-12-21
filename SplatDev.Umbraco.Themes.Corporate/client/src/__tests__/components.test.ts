import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "./helpers";
import * as corp from "../corporate";

const TAGS = ["corp-hero", "corp-card", "corp-stats", "corp-quote", "corp-cta", "corp-work", "corp-insights"];
const CONTRACT = [
  "--sd-color-primary", "--sd-color-accent", "--sd-color-ink", "--sd-color-surface", "--sd-color-muted",
  "--sd-font-display", "--sd-font-body", "--sd-radius",
  ...Array.from({ length: 8 }, (_, i) => `--sd-space-${i + 1}`),
];

// corp-insights refreshes on connect; here it meets no GraphQL server and keeps its rows.
beforeEach(() => { vi.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });

/** Rendered text of a shadow root, leaving out the <style> elements jsdom adds for styles. */
function shadowText(el: HTMLElement): string {
  const walker = document.createTreeWalker(el.shadowRoot!, NodeFilter.SHOW_TEXT);
  let text = "";
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest("style")) continue;
    text += n.textContent;
  }
  return text.trim();
}

const slotNames = (el: HTMLElement) =>
  [...el.shadowRoot!.querySelectorAll("slot")].map((s) => s.getAttribute("name") ?? "");

describe("corp-* elements", () => {
  it.each(TAGS)("%s is defined", (tag) => {
    expect(customElements.get(tag)).toBeTruthy();
  });

  it.each(TAGS)("%s renders no text of its own", async (tag) => {
    const el = await mount(tag);
    expect(shadowText(el)).toBe("");
  });

  it.each([
    ["corp-hero", ["eyebrow", "title", "lead", "actions", "media", "badge"]],
    ["corp-card", ["index", "title", "", "link"]],
    ["corp-stats", [""]],
    ["corp-quote", ["", "photo", "name", "role"]],
    ["corp-cta", ["title", "", "actions"]],
    ["corp-work", ["title", "items"]],
    ["corp-insights", ["title", "items"]],
  ])("%s exposes its slots", async (tag, slots) => {
    const el = await mount(tag);
    expect(new Set(slotNames(el))).toEqual(new Set(slots));
  });

  it("corp-card links its title when href is set, and only to a safe URL", async () => {
    const plain = await mount("corp-card", {}, `<h3 slot="title">T</h3>`);
    expect(plain.shadowRoot!.querySelector("a")).toBeNull();
    const linked = await mount("corp-card", { href: "/services/x" }, `<h3 slot="title">T</h3>`);
    const a = linked.shadowRoot!.querySelector("a")!;
    expect(a.getAttribute("href")).toBe("/services/x");
    expect(a.querySelector('slot[name="title"]')).not.toBeNull();
    const bad = await mount("corp-card", { href: "javascript:alert(1)" }, `<h3 slot="title">T</h3>`);
    expect(bad.shadowRoot!.querySelector("a")).toBeNull();
  });

  it("corp-quote wraps the quote in a blockquote inside a figure", async () => {
    const el = await mount("corp-quote", {}, `<p>Q</p><span slot="name">N</span>`);
    expect(el.shadowRoot!.querySelector("figure blockquote slot:not([name])")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("figure figcaption slot[name=name]")).not.toBeNull();
  });

  it("corp-hero hides empty optional regions", async () => {
    const el = await mount("corp-hero", {}, `<h1 slot="title">T</h1>`);
    const box = (n: string) => el.shadowRoot!.querySelector<HTMLElement>(`slot[name="${n}"]`)!.parentElement!;
    expect(box("media").closest("[hidden]")).not.toBeNull();
    expect(box("badge").closest("[hidden]")).not.toBeNull();
    expect(box("title").closest("[hidden]")).toBeNull();
  });

  const classes = Object.entries(corp).filter(([n]) => /^Corp[A-Z]/.test(n));
  it("exports a class per element", () => {
    expect(classes.map(([n]) => n).sort()).toEqual(
      ["CorpCard", "CorpCta", "CorpHero", "CorpInsights", "CorpQuote", "CorpStats", "CorpWork"]);
  });

  describe.each(classes)("styles of %s", (_name, cls) => {
    const text = (cls as unknown as { elementStyles: { cssText: string }[] }).elementStyles.map((s) => s.cssText).join("\n");
    it("uses only contract --sd- names", () => {
      const names = new Set(text.match(/--sd-[a-z0-9-]+/g));
      expect([...names].filter((n) => !CONTRACT.includes(n))).toEqual([]);
    });
    it("gives every var(--sd-*) a fallback", () => {
      expect(text.match(/var\(--sd-[a-z0-9-]+\s*\)/g)).toBeNull();
    });
    it("declares no --sd-* custom property (tokens belong to kit.css on :where(:root))", () => {
      expect(text.match(/--sd-[a-z0-9-]+\s*:/g)).toBeNull();
    });
  });
});
