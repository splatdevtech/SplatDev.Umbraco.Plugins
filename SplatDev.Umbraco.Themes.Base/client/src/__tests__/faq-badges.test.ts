import { afterEach, describe, expect, it } from "vitest";
import "../core";

type El = HTMLElement & { updateComplete: Promise<unknown> };

async function mount(tag: string, attrs: Record<string, string> = {}, inner = ""): Promise<El> {
  const el = document.createElement(tag) as El;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.innerHTML = inner;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const items = (faq: HTMLElement) => [...faq.querySelectorAll<El>("sd-faq-item")];
const btn = (item: HTMLElement) => item.shadowRoot!.querySelector<HTMLButtonElement>("button")!;
const ITEMS = `
  <sd-faq-item><span slot="question">Q1</span><p>Answer one</p></sd-faq-item>
  <sd-faq-item><span slot="question">Q2</span><p>Answer two</p></sd-faq-item>`;

afterEach(() => { document.body.innerHTML = ""; });

describe("sd-faq", () => {
  it("faq: clicking a question toggles aria-expanded and open", async () => {
    const faq = await mount("sd-faq", {}, ITEMS);
    const [a] = items(faq);
    await a.updateComplete;
    expect(btn(a).getAttribute("aria-expanded")).toBe("false");
    expect(a.hasAttribute("open")).toBe(false);
    btn(a).click();
    await a.updateComplete;
    expect(btn(a).getAttribute("aria-expanded")).toBe("true");
    expect(a.hasAttribute("open")).toBe(true);
    btn(a).click();
    await a.updateComplete;
    expect(btn(a).getAttribute("aria-expanded")).toBe("false");
    expect(a.hasAttribute("open")).toBe(false);
  });

  it("faq single: opening one closes the others", async () => {
    const faq = await mount("sd-faq", { single: "" }, ITEMS);
    const [a, b] = items(faq);
    await Promise.all([a.updateComplete, b.updateComplete]);
    btn(a).click();
    await a.updateComplete;
    btn(b).click();
    await Promise.all([a.updateComplete, b.updateComplete]);
    expect(a.hasAttribute("open")).toBe(false);
    expect(b.hasAttribute("open")).toBe(true);
    expect(btn(a).getAttribute("aria-expanded")).toBe("false");
  });

  it("faq without single leaves siblings open", async () => {
    const faq = await mount("sd-faq", {}, ITEMS);
    const [a, b] = items(faq);
    await Promise.all([a.updateComplete, b.updateComplete]);
    btn(a).click(); btn(b).click();
    await Promise.all([a.updateComplete, b.updateComplete]);
    expect(a.hasAttribute("open") && b.hasAttribute("open")).toBe(true);
  });

  it("faq answers are light DOM", async () => {
    const faq = await mount("sd-faq", {}, ITEMS);
    const [a] = items(faq);
    await a.updateComplete;
    expect(a.hasAttribute("open")).toBe(false);
    expect(a.textContent).toContain("Answer one");
    expect(a.querySelector("p")).not.toBeNull();
  });

  it("faq wiring: aria-controls -> region, region labelled by button, hidden when closed", async () => {
    const faq = await mount("sd-faq", {}, ITEMS);
    const [a] = items(faq);
    await a.updateComplete;
    const root = a.shadowRoot!;
    const b = btn(a);
    const region = root.getElementById(b.getAttribute("aria-controls")!)!;
    expect(region.getAttribute("role")).toBe("region");
    expect(region.getAttribute("aria-labelledby")).toBe(b.id);
    expect(root.getElementById(b.id)).toBe(b);
    expect(region.hasAttribute("hidden")).toBe(true);
    b.click();
    await a.updateComplete;
    expect(region.hasAttribute("hidden")).toBe(false);
  });

  it("faq heading wrapper defaults to level 3 and honours heading-level; button holds no heading", async () => {
    const faq = await mount("sd-faq", {}, ITEMS);
    const [a] = items(faq);
    await a.updateComplete;
    const h = a.shadowRoot!.querySelector("[role=heading]")!;
    expect(h.getAttribute("aria-level")).toBe("3");
    expect(h.contains(btn(a))).toBe(true);
    a.setAttribute("heading-level", "2");
    await a.updateComplete;
    expect(a.shadowRoot!.querySelector("[role=heading]")!.getAttribute("aria-level")).toBe("2");
  });

  it("faq toggle event is bubbling, composed and carries detail.open", async () => {
    const faq = await mount("sd-faq", {}, ITEMS);
    const [a] = items(faq);
    await a.updateComplete;
    const seen: Event[] = [];
    document.body.addEventListener("sd-faq-toggle", (e) => seen.push(e));
    btn(a).click();
    await a.updateComplete;
    expect(seen).toHaveLength(1);
    expect(seen[0].bubbles && seen[0].composed).toBe(true);
    expect((seen[0] as CustomEvent).detail).toEqual({ open: true });
  });

  it("faq item that starts open is expanded", async () => {
    const faq = await mount("sd-faq", {}, '<sd-faq-item open><span slot="question">Q</span>A</sd-faq-item>');
    const [a] = items(faq);
    await a.updateComplete;
    expect(btn(a).getAttribute("aria-expanded")).toBe("true");
  });

  it("faq single keeps only the first of several initially open items", async () => {
    const faq = await mount("sd-faq", { single: "" },
      '<sd-faq-item open><span slot="question">Q1</span>A1</sd-faq-item><sd-faq-item open><span slot="question">Q2</span>A2</sd-faq-item>');
    const [a, b] = items(faq);
    await Promise.all([a.updateComplete, b.updateComplete]);
    await faq.updateComplete;
    await Promise.all([a.updateComplete, b.updateComplete]);
    expect(a.hasAttribute("open")).toBe(true);
    expect(b.hasAttribute("open")).toBe(false);
  });
});

describe("sd-faq fix round 1", () => {
  it("I1 a nested faq's toggle does not close the outer item holding it", async () => {
    const faq = await mount("sd-faq", { single: "" },
      `<sd-faq-item open><span slot="question">Outer</span>
         <sd-faq single><sd-faq-item><span slot="question">Inner</span>deep</sd-faq-item></sd-faq>
       </sd-faq-item>
       <sd-faq-item><span slot="question">Other</span>x</sd-faq-item>`);
    const outer = faq.querySelector<El>(":scope > sd-faq-item")!;
    const inner = faq.querySelector<El>("sd-faq-item sd-faq sd-faq-item")!;
    await Promise.all([outer.updateComplete, inner.updateComplete]);
    expect(outer.hasAttribute("open")).toBe(true);
    btn(inner).click();
    await Promise.all([outer.updateComplete, inner.updateComplete]);
    expect(inner.hasAttribute("open")).toBe(true);
    expect(outer.hasAttribute("open")).toBe(true);
  });

  it("a programmatic open in single mode closes siblings, with one event per change", async () => {
    const faq = await mount("sd-faq", { single: "" }, ITEMS);
    const [a, b] = items(faq) as (El & { open: boolean })[];
    await Promise.all([a.updateComplete, b.updateComplete]);
    const seen: boolean[] = [];
    faq.addEventListener("sd-faq-toggle", (e) => seen.push((e as CustomEvent).detail.open));
    a.open = true;
    await a.updateComplete;
    b.open = true;
    await Promise.all([a.updateComplete, b.updateComplete]);
    await Promise.all([a.updateComplete, b.updateComplete]);
    expect(a.open).toBe(false);
    expect(b.open).toBe(true);
    expect(seen).toEqual([true, true, false]);
  });

  it("a click fires exactly one toggle event", async () => {
    const faq = await mount("sd-faq", {}, ITEMS);
    const [a] = items(faq);
    await a.updateComplete;
    let n = 0;
    faq.addEventListener("sd-faq-toggle", () => n++);
    btn(a).click();
    await a.updateComplete;
    expect(n).toBe(1);
  });
});

describe("sd-store-badges", () => {
  const links = (el: HTMLElement) => [...el.shadowRoot!.querySelectorAll("a")];

  it("badges: only ios rendered when android-href empty", async () => {
    const el = await mount("sd-store-badges", { "ios-href": "https://apps.example/ios" });
    const a = links(el);
    expect(a).toHaveLength(1);
    expect(a[0].getAttribute("href")).toBe("https://apps.example/ios");
    expect(a[0].textContent).toContain("Download on the App Store");
    expect(a[0].getAttribute("rel")).toBe("noopener");
    expect(a[0].hasAttribute("target")).toBe(false);
    expect(a[0].querySelector("svg")).not.toBeNull();
  });

  it("badges: renders nothing when both empty", async () => {
    const el = await mount("sd-store-badges");
    expect(el.shadowRoot!.querySelectorAll("a")).toHaveLength(0);
    expect(el.shadowRoot!.querySelector(".row")).toBeNull();
  });

  it("badges: whitespace-only href counts as empty", async () => {
    const el = await mount("sd-store-badges", { "ios-href": "   ", "android-href": "\n\t" });
    expect(links(el)).toHaveLength(0);
  });

  it("badges: android default label, both rendered, custom labels", async () => {
    const el = await mount("sd-store-badges", { "ios-href": "/i", "android-href": "/a" });
    expect(links(el).map((a) => a.textContent!.trim())).toEqual(["Download on the App Store", "Get it on Google Play"]);
    const p = await mount("sd-store-badges", { "ios-href": "/i", "android-href": "/a", "ios-label": "Baixar", "android-label": "Obter" });
    expect(links(p).map((a) => a.textContent!.trim())).toEqual(["Baixar", "Obter"]);
  });

  it("badges: javascript:, data: and vbscript: hrefs are treated as empty; relative and http(s) kept", async () => {
    const bad = ["javascript:alert(1)", "  JaVaScRiPt:alert(1)", "\u0001\tjava\nscript:alert(1)", "data:text/html,x", "VBScript:x"];
    for (const h of bad) {
      const el = await mount("sd-store-badges", { "ios-href": h, "android-href": h });
      expect(links(el), h).toHaveLength(0);
    }
    const ok = await mount("sd-store-badges", { "ios-href": "/app/ios", "android-href": "https://play.example/x" });
    expect(links(ok).map((a) => a.getAttribute("href"))).toEqual(["/app/ios", "https://play.example/x"]);
    const mixed = await mount("sd-store-badges", { "ios-href": "javascript:x", "android-href": "http://a.example" });
    expect(links(mixed)).toHaveLength(1);
  });
});
