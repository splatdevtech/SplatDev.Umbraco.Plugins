import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import "../core";
import { hasConsent, readConsent, writeConsent, resetConsent } from "../core";

const TAGS = ["sd-nav", "sd-footer", "sd-consent-banner", "sd-button", "sd-section", "sd-marquee", "sd-before-after", "sd-faq", "sd-faq-item", "sd-store-badges"];

function stubMedia(reduced: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: reduced && q.includes("prefers-reduced-motion"),
    media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
}

async function mount<T extends HTMLElement>(tag: string, attrs: Record<string, string> = {}, inner = ""): Promise<T> {
  const el = document.createElement(tag) as T;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.innerHTML = inner;
  document.body.appendChild(el);
  await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
  return el;
}

beforeEach(() => {
  localStorage.clear();
  stubMedia(false);
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("components", () => {
  it.each(TAGS)("every sd tag is defined after importing core: %s", (tag) => {
    expect(customElements.get(tag)).toBeTruthy();
  });

  it("sd-button renders <a> with href, <button> without", async () => {
    const a = await mount<HTMLElement>("sd-button", { href: "/x" }, "Go");
    expect(a.shadowRoot!.querySelector("a")?.getAttribute("href")).toBe("/x");
    expect(a.shadowRoot!.querySelector("button")).toBeNull();
    const b = await mount<HTMLElement>("sd-button", {}, "Go");
    expect(b.shadowRoot!.querySelector("button")).not.toBeNull();
    expect(b.shadowRoot!.querySelector("a")).toBeNull();
  });

  it("sd-nav toggles aria-expanded and closes on Escape", async () => {
    const nav = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-nav");
    const btn = () => nav.shadowRoot!.querySelector<HTMLButtonElement>("button.toggle")!;
    expect(btn().tagName).toBe("BUTTON");
    expect(btn().getAttribute("aria-expanded")).toBe("false");
    btn().click();
    await nav.updateComplete;
    expect(btn().getAttribute("aria-expanded")).toBe("true");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nav.updateComplete;
    expect(btn().getAttribute("aria-expanded")).toBe("false");
  });

  it("sd-nav gets scrolled past the threshold", async () => {
    const nav = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-nav", { "scroll-threshold": "10" });
    expect(nav.hasAttribute("scrolled")).toBe(false);
    Object.defineProperty(window, "scrollY", { value: 100, configurable: true });
    window.dispatchEvent(new Event("scroll"));
    await nav.updateComplete;
    expect(nav.hasAttribute("scrolled")).toBe(true);
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });

  it("sd-footer has no default text", async () => {
    const f = await mount<HTMLElement>("sd-footer");
    expect(f.shadowRoot!.querySelector("footer")!.textContent!.trim()).toBe("");
  });

  it("consent: accept stores analytics=true and fires sd-consent-change", async () => {
    const seen: unknown[] = [];
    window.addEventListener("sd-consent-change", (e) => seen.push((e as CustomEvent).detail), { once: true });
    const el = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-consent-banner");
    el.shadowRoot!.querySelector<HTMLButtonElement>("button.accept")!.click();
    await el.updateComplete;
    expect(JSON.parse(localStorage.getItem("sd-consent")!)).toMatchObject({ v: 1, analytics: true, marketing: true });
    expect(seen).toEqual([{ analytics: true, marketing: true }]);
    expect(hasConsent("analytics")).toBe(true);
    expect(el.shadowRoot!.querySelector(".banner")).toBeNull();
  });

  it("consent: reject stores analytics=false, banner hidden after re-create, hasConsent('analytics') === false", async () => {
    const el = await mount<HTMLElement>("sd-consent-banner");
    el.shadowRoot!.querySelector<HTMLButtonElement>("button.reject")!.click();
    expect(readConsent()).toMatchObject({ v: 1, analytics: false, marketing: false });
    expect(hasConsent("analytics")).toBe(false);
    const again = await mount<HTMLElement>("sd-consent-banner");
    expect(again.shadowRoot!.querySelector(".banner")).toBeNull();
  });

  it.each(["not json", '{"v":2,"analytics":true,"marketing":true,"at":"x"}', '{"v":1,"analytics":"yes"}'])(
    "consent: malformed or unknown-version value %s counts as no consent", async (raw) => {
      localStorage.setItem("sd-consent", raw);
      expect(readConsent()).toBeNull();
      expect(hasConsent("analytics")).toBe(false);
      const el = await mount<HTMLElement>("sd-consent-banner");
      expect(el.shadowRoot!.querySelector(".banner")).not.toBeNull();
    });

  it("sd-marquee is paused when matchMedia('(prefers-reduced-motion: reduce)') matches", async () => {
    stubMedia(true);
    const m = await mount<HTMLElement & { paused: boolean; updateComplete: Promise<unknown> }>("sd-marquee");
    await m.updateComplete;
    expect(m.paused).toBe(true);
    expect(m.shadowRoot!.querySelector(".track")!.classList.contains("paused")).toBe(true);
  });

  it("sd-marquee runs when motion is allowed and survives a missing matchMedia", async () => {
    const m = await mount<HTMLElement & { paused: boolean }>("sd-marquee");
    expect(m.paused).toBe(false);
    vi.stubGlobal("matchMedia", undefined);
    const n = await mount<HTMLElement & { paused: boolean }>("sd-marquee");
    expect(n.paused).toBe(false);
  });

  it("sd-section reveal shows content immediately under reduced motion", async () => {
    stubMedia(true);
    const s = await mount<HTMLElement>("sd-section", { reveal: "" }, "<p>x</p>");
    expect(s.shadowRoot!.querySelector("section")!.hasAttribute("data-revealed")).toBe(true);
  });

  it("sd-section reveal shows content immediately with no IntersectionObserver", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const s = await mount<HTMLElement>("sd-section", { reveal: "" }, "<p>x</p>");
    expect(s.shadowRoot!.querySelector("section")!.hasAttribute("data-revealed")).toBe(true);
  });

  it("sd-section reveal waits for IntersectionObserver when motion is allowed", async () => {
    let cb: IntersectionObserverCallback = () => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(c: IntersectionObserverCallback) { cb = c; }
      observe() {} unobserve() {} disconnect() {}
    });
    const s = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-section", { reveal: "" });
    expect(s.shadowRoot!.querySelector("section")!.hasAttribute("data-revealed")).toBe(false);
    cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    await s.updateComplete;
    expect(s.shadowRoot!.querySelector("section")!.hasAttribute("data-revealed")).toBe(true);
  });

  it("sd-before-after range input updates position and has an accessible name", async () => {
    const el = await mount<HTMLElement & { position: number; updateComplete: Promise<unknown> }>(
      "sd-before-after", { position: "30" });
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('input[type="range"]')!;
    expect(input.getAttribute("aria-label")).toBeTruthy();
    expect(input.value).toBe("30");
    input.value = "80";
    input.dispatchEvent(new Event("input"));
    await el.updateComplete;
    expect(el.position).toBe(80);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe("built output", () => {
  const dist = resolve(__dirname, "../../../App_Plugins/ThemesBase/dist");
  it("no Derma strings (run vite build first)", () => {
    expect(existsSync(dist)).toBe(true);
    const files = walk(dist).filter((f) => f.endsWith(".js"));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(readFileSync(f, "utf8")).not.toMatch(/Derma|Sorocaba|Agendar|Antes|Depois/);
  });
});

const tick = () => new Promise((r) => setTimeout(r, 0));

describe("fix round 1", () => {
  it("I1 sd-marquee clones into the light DOM as inert, aria-hidden, id-free slot=copy nodes", async () => {
    const m = await mount<HTMLElement & { updateComplete: Promise<unknown> }>(
      "sd-marquee", {}, '<a id="x" href="/a"><span id="y">One</span></a>');
    await tick();
    const clones = () => [...m.querySelectorAll(":scope > [data-sd-clone]")];
    expect(clones()).toHaveLength(1);
    for (const c of clones()) {
      expect(c.getAttribute("slot")).toBe("copy");
      expect(c.getAttribute("aria-hidden")).toBe("true");
      expect(c.hasAttribute("inert")).toBe(true);
      expect(c.hasAttribute("id")).toBe(false);
      expect(c.querySelector("[id]")).toBeNull();
    }
    expect(m.querySelector("#x")).not.toBeNull(); // original keeps its id
    const extra = document.createElement("a");
    extra.href = "/b";
    extra.textContent = "Two";
    m.appendChild(extra);
    await tick();
    expect(clones()).toHaveLength(2);
    expect(m.querySelectorAll("[data-sd-clone] [data-sd-clone]")).toHaveLength(0);
  });

  it("I2 sd-consent-banner renders a named region, overridable with banner-label", async () => {
    const a = await mount<HTMLElement>("sd-consent-banner");
    const r = a.shadowRoot!.querySelector("section")!;
    expect(r.getAttribute("aria-label")).toBe("Cookie consent");
    expect(r.hasAttribute("aria-live")).toBe(false);
    expect(a.shadowRoot!.querySelector('[role="dialog"]')).toBeNull();
    const b = await mount<HTMLElement>("sd-consent-banner", { "banner-label": "Privacidade" });
    expect(b.shadowRoot!.querySelector("section")!.getAttribute("aria-label")).toBe("Privacidade");
  });

  it("I3 sd-section reveal restarts observation after remove and re-append", async () => {
    let observed = 0;
    let cb: IntersectionObserverCallback = () => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(c: IntersectionObserverCallback) { cb = c; }
      observe() { observed++; } unobserve() {} disconnect() {}
    });
    const s = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-section", { reveal: "" });
    expect(observed).toBe(1);
    s.remove();
    document.body.appendChild(s);
    await s.updateComplete;
    expect(observed).toBe(2);
    expect(s.shadowRoot!.querySelector("section")!.hasAttribute("data-revealed")).toBe(false);
    cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    await s.updateComplete;
    expect(s.shadowRoot!.querySelector("section")!.hasAttribute("data-revealed")).toBe(true);
    s.remove();
    document.body.appendChild(s);
    await s.updateComplete;
    expect(s.shadowRoot!.querySelector("section")!.hasAttribute("data-revealed")).toBe(true);
    expect(observed).toBe(2);
  });

  it("I4 sd-section wraps no heading and hides an empty head", async () => {
    const e = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-section", {}, "<p>body</p>");
    await tick();
    expect(e.shadowRoot!.querySelectorAll("h1,h2,h3,h4,h5,h6")).toHaveLength(0);
    expect(e.shadowRoot!.querySelector(".head")!.hasAttribute("hidden")).toBe(true);
    const f = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-section", {}, '<h3 slot="title">T</h3>');
    await tick();
    await f.updateComplete;
    expect(f.shadowRoot!.querySelectorAll("h1,h2,h3,h4,h5,h6")).toHaveLength(0);
    expect(f.shadowRoot!.querySelector(".head")!.hasAttribute("hidden")).toBe(false);
  });

  it("R9 sd-section has media and items slots", async () => {
    const e = await mount<HTMLElement>("sd-section");
    expect(e.shadowRoot!.querySelector('.media > slot[name="media"]')).not.toBeNull();
    expect(e.shadowRoot!.querySelector('.items > slot[name="items"]')).not.toBeNull();
  });

  it("R9 sd-section hides empty media and items wrappers and shows filled ones", async () => {
    type S = HTMLElement & { updateComplete: Promise<unknown> };
    const empty = await mount<S>("sd-section", {}, "<p>body</p>");
    await tick();
    expect(empty.shadowRoot!.querySelector(".media")!.hasAttribute("hidden")).toBe(true);
    expect(empty.shadowRoot!.querySelector(".items")!.hasAttribute("hidden")).toBe(true);
    expect(empty.shadowRoot!.querySelector(".layout")!.classList.contains("with-media")).toBe(false);

    const filled = await mount<S>("sd-section", {},
      '<img slot="media" alt="m"><article slot="items">a</article><article slot="items">b</article>');
    await tick();
    await filled.updateComplete;
    expect(filled.shadowRoot!.querySelector(".media")!.hasAttribute("hidden")).toBe(false);
    expect(filled.shadowRoot!.querySelector(".items")!.hasAttribute("hidden")).toBe(false);
    expect(filled.shadowRoot!.querySelector(".layout")!.classList.contains("with-media")).toBe(true);
    const assigned = filled.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="items"]')!.assignedElements();
    expect(assigned).toHaveLength(2);

    // Removing the media element hides the media wrapper again (slotchange).
    filled.querySelector('[slot="media"]')!.remove();
    await tick();
    await filled.updateComplete;
    expect(filled.shadowRoot!.querySelector(".media")!.hasAttribute("hidden")).toBe(true);
  });

  it("I5 sd-nav aria-controls targets the panel and Escape returns focus to the toggle", async () => {
    const nav = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-nav");
    const btn = nav.shadowRoot!.querySelector<HTMLButtonElement>("button.toggle")!;
    const id = btn.getAttribute("aria-controls")!;
    expect(nav.shadowRoot!.getElementById(id)).not.toBeNull();
    // jsdom ignores media queries, so the toggle (display:none outside the mobile query) cannot take real focus.
    const focus = vi.spyOn(btn, "focus");
    btn.click();
    await nav.updateComplete;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nav.updateComplete;
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("I5 sd-button with disabled and href renders no focusable anchor", async () => {
    const b = await mount<HTMLElement>("sd-button", { href: "/x", disabled: "" }, "Go");
    expect(b.shadowRoot!.querySelector("a[href]")).toBeNull();
    expect(b.shadowRoot!.querySelector("button")!.hasAttribute("disabled")).toBe(true);
  });

  it("a sd-nav closes when a link in it is activated", async () => {
    const nav = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-nav", {}, '<a slot="links" href="#go">Go</a>');
    const btn = nav.shadowRoot!.querySelector<HTMLButtonElement>("button.toggle")!;
    btn.click();
    await nav.updateComplete;
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    nav.querySelector("a")!.click();
    await nav.updateComplete;
    expect(btn.getAttribute("aria-expanded")).toBe("false");
  });

  it("b sd-before-after hides visual labels, exposes aria-valuetext and clamps position", async () => {
    const el = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-before-after", { position: "abc" });
    const input = () => el.shadowRoot!.querySelector<HTMLInputElement>("input")!;
    for (const l of el.shadowRoot!.querySelectorAll(".label")) expect(l.getAttribute("aria-hidden")).toBe("true");
    expect(input().getAttribute("aria-valuetext")).toMatch(/^50%/);
    el.setAttribute("position", "150");
    await el.updateComplete;
    expect(input().getAttribute("aria-valuetext")).toMatch(/^100%/);
    el.setAttribute("position", "-20");
    await el.updateComplete;
    expect(input().getAttribute("aria-valuetext")).toMatch(/^0%/);
  });

  it("c resetConsent clears storage, announces both false and re-shows banners", async () => {
    const el = await mount<HTMLElement & { updateComplete: Promise<unknown> }>("sd-consent-banner");
    writeConsent({ analytics: true, marketing: true });
    el.shadowRoot!.querySelector<HTMLButtonElement>("button.accept")!.click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".banner")).toBeNull();
    const seen: unknown[] = [];
    window.addEventListener("sd-consent-change", (e) => seen.push((e as CustomEvent).detail), { once: true });
    resetConsent();
    await el.updateComplete;
    expect(localStorage.getItem("sd-consent")).toBeNull();
    expect(readConsent()).toBeNull();
    expect(seen).toEqual([{ analytics: false, marketing: false }]);
    expect(el.shadowRoot!.querySelector(".banner")).not.toBeNull();
  });
});
