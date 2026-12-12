import { i as d, n, r as x, a as p, b as l, t as u, A as k } from "./chunks/state-CxhrYE5D.js";
const f = d`
  :host {
    display: block;
    box-sizing: border-box;
    font-family: var(--sd-font-body, system-ui, -apple-system, "Segoe UI", sans-serif);
    font-size: 1rem;
    line-height: 1.5;
    color: var(--sd-color-ink, #1a1a1a);
  }
  :host([hidden]) {
    display: none;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  h1, h2, h3, h4 {
    font-family: var(--sd-font-display, var(--sd-font-body, system-ui, sans-serif));
    color: var(--sd-color-ink, #111111);
    margin: 0 0 var(--sd-space-2, 0.5rem);
  }
  .sd-muted {
    color: var(--sd-color-muted, #6b7280);
  }
  a {
    color: var(--sd-color-accent, var(--sd-color-primary, #2563eb));
  }
  img {
    max-width: 100%;
    height: auto;
    border-radius: var(--sd-radius, 0.5rem);
  }
  .sd-card {
    background: var(--sd-color-surface, #ffffff);
    border: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 25%, transparent);
    border-radius: var(--sd-radius, 0.5rem);
    padding: var(--sd-space-4, 1rem);
    box-shadow: 0 1px 2px color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 10%, transparent);
  }
  .sd-button {
    display: inline-block;
    padding: var(--sd-space-2, 0.5rem) var(--sd-space-4, 1rem);
    background: var(--sd-color-primary, #2563eb);
    color: #ffffff;
    border: 0;
    border-radius: var(--sd-radius, 0.5rem);
    text-decoration: none;
    cursor: pointer;
  }
  .sd-grid {
    display: grid;
    gap: var(--sd-space-4, 1rem);
    grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
  }
`;
class N extends Error {
  constructor(e, a = {}) {
    super(e), this.name = "GqlError", this.code = a.code, this.status = a.status;
  }
}
function R(t = document.documentElement) {
  return {
    endpoint: t.getAttribute("data-sd-graphql") || "/graphql",
    culture: t.getAttribute("data-sd-culture") || t.getAttribute("lang") || ""
  };
}
const S = /* @__PURE__ */ new Map();
function ye() {
  S.clear();
}
function we(t, e, a = {}) {
  const s = a.config ?? R(), r = { ...e };
  r.culture === void 0 && s.culture && (r.culture = s.culture);
  const o = `${s.endpoint}|${s.culture}|${t}|${JSON.stringify(r)}`, i = S.get(o);
  if (i) return H(i, a.signal);
  const K = a.fetchImpl ?? fetch, q = (async () => {
    var B, U;
    const y = await K(s.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: t, variables: r })
    });
    if (!y.ok) throw new N(`GraphQL request failed (${y.status})`, { status: y.status });
    let j;
    try {
      j = await y.json();
    } catch {
      throw new N("GraphQL response was not valid JSON", { status: y.status });
    }
    if ((B = j.errors) != null && B.length) {
      const G = j.errors[0];
      throw new N(G.message ?? "GraphQL error", { code: (U = G.extensions) == null ? void 0 : U.code, status: y.status });
    }
    return j.data;
  })();
  return S.set(o, q), q.catch(() => {
    S.get(o) === q && S.delete(o);
  }), H(q, a.signal);
}
function H(t, e) {
  return e ? e.aborted ? Promise.reject(new DOMException("Aborted", "AbortError")) : new Promise((a, s) => {
    const r = () => s(new DOMException("Aborted", "AbortError"));
    e.addEventListener("abort", r, { once: !0 }), t.then(a, s).finally(() => e.removeEventListener("abort", r));
  }) : t;
}
const xe = `query Courses($category: String, $first: Int, $skip: Int, $culture: String) {
  courses(category: $category, first: $first, skip: $skip, culture: $culture) {
    key name url category summary imageUrl startDate durationHours format classSize seatsLeft enrolUrl
  }
}`, $e = `query CaseStudies($industry: String, $first: Int, $skip: Int, $culture: String) {
  caseStudies(industry: $industry, first: $first, skip: $skip, culture: $culture) {
    key name url industry summary imageUrl
  }
}`, ke = `query Articles($first: Int, $skip: Int, $culture: String) {
  articles(first: $first, skip: $skip, culture: $culture) {
    key name url summary imageUrl publishDate
  }
}`, Se = `query PricingPlans($culture: String) {
  pricingPlans(culture: $culture) {
    key name description monthlyPrice yearlyPrice currency features isPopular ctaText ctaUrl sortOrder
  }
}`, Ce = `query Testimonials($kind: String, $first: Int, $skip: Int, $culture: String) {
  testimonials(kind: $kind, first: $first, skip: $skip, culture: $culture) {
    key quote authorName authorRole kind photoUrl
  }
}`, _e = `query Changelog($first: Int, $skip: Int, $culture: String) {
  changelog(first: $first, skip: $skip, culture: $culture) {
    key version title body releaseDate
  }
}`, Oe = `query AppConfig($culture: String) {
  appConfig(culture: $culture) {
    iosStoreUrl androidStoreUrl minimumIosVersion minimumAndroidVersion featureFlags
  }
}`;
class Ee {
  constructor(e, a) {
    this.host = e, this.run = a, this.status = "idle", e.addController(this);
  }
  hostConnected() {
    this.refresh();
  }
  hostDisconnected() {
    var e;
    (e = this.abort) == null || e.abort();
  }
  async refresh() {
    var a;
    (a = this.abort) == null || a.abort();
    const e = new AbortController();
    this.abort = e, this.status = "loading", this.host.requestUpdate();
    try {
      const s = await this.run(R(), e.signal);
      if (e.signal.aborted) return;
      this.value = s, this.error = void 0, this.status = "done";
    } catch (s) {
      if (e.signal.aborted) return;
      this.error = s, this.status = "error", console.warn("[splatdev-themes] GraphQL request failed; keeping server-rendered content.", s);
    }
    this.host.requestUpdate();
  }
}
const M = "sd-consent", F = "sd-consent-change", D = "sd-consent-reset";
function W() {
  try {
    const t = window.localStorage.getItem(M);
    if (!t) return null;
    const e = JSON.parse(t);
    return !e || typeof e != "object" || e.v !== 1 || typeof e.analytics != "boolean" || typeof e.marketing != "boolean" ? null : { v: 1, analytics: e.analytics, marketing: e.marketing, at: String(e.at ?? "") };
  } catch {
    return null;
  }
}
function Le(t) {
  const e = W();
  return e ? e[t] === !0 : !1;
}
function Q(t) {
  const e = {
    v: 1,
    analytics: t.analytics,
    marketing: t.marketing,
    at: (/* @__PURE__ */ new Date()).toISOString()
  };
  try {
    window.localStorage.setItem(M, JSON.stringify(e));
  } catch {
  }
  return window.dispatchEvent(
    new CustomEvent(F, { detail: { analytics: e.analytics, marketing: e.marketing } })
  ), e;
}
function Pe() {
  try {
    window.localStorage.removeItem(M);
  } catch {
  }
  window.dispatchEvent(new CustomEvent(F, { detail: { analytics: !1, marketing: !1 } })), window.dispatchEvent(new CustomEvent(D));
}
var V = Object.defineProperty, X = Object.getOwnPropertyDescriptor, O = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? X(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = (s ? i(e, a, r) : i(r)) || r);
  return s && r && V(e, a, r), r;
};
let v = class extends p {
  constructor() {
    super(...arguments), this.scrollThreshold = 50, this.menuLabel = "Menu", this.scrolled = !1, this.open = !1, this.onScroll = () => {
      this.scrolled = window.scrollY > this.scrollThreshold;
    }, this.onKey = (t) => {
      var e, a;
      t.key === "Escape" && this.open && (this.open = !1, (a = (e = this.shadowRoot) == null ? void 0 : e.querySelector(".toggle")) == null || a.focus());
    };
  }
  connectedCallback() {
    super.connectedCallback(), window.addEventListener("scroll", this.onScroll, { passive: !0 }), window.addEventListener("keydown", this.onKey), this.onScroll();
  }
  disconnectedCallback() {
    super.disconnectedCallback(), window.removeEventListener("scroll", this.onScroll), window.removeEventListener("keydown", this.onKey);
  }
  render() {
    return l`
      <nav part="nav">
        <div class="logo"><slot name="logo"></slot></div>
        <button class="toggle" type="button" aria-expanded=${this.open ? "true" : "false"}
          aria-controls="panel" @click=${() => this.open = !this.open}>${this.menuLabel}</button>
        <div class="panel ${this.open ? "open" : ""}" id="panel" part="panel">
          <div class="links" @click=${() => this.open = !1}><slot name="links"></slot></div>
          <div class="cta"><slot name="cta"></slot></div>
        </div>
      </nav>
    `;
  }
};
v.styles = [
  f,
  d`
      :host { position: sticky; top: 0; z-index: 90; background: transparent; transition: background 0.3s ease, box-shadow 0.3s ease; }
      :host([scrolled]) {
        background: color-mix(in srgb, var(--sd-color-surface, #ffffff) 92%, transparent);
        backdrop-filter: blur(12px);
        box-shadow: 0 4px 24px color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 10%, transparent);
      }
      nav {
        display: flex; align-items: center; justify-content: space-between;
        gap: var(--sd-space-4, 1rem);
        padding: var(--sd-space-4, 1rem) var(--sd-space-6, 2rem);
        transition: padding 0.3s ease;
      }
      :host([scrolled]) nav { padding-top: var(--sd-space-2, 0.5rem); padding-bottom: var(--sd-space-2, 0.5rem); }
      .logo { display: flex; align-items: center; }
      .panel { display: flex; align-items: center; gap: var(--sd-space-5, 1.5rem); }
      .links { display: flex; align-items: center; gap: var(--sd-space-5, 1.5rem); font-weight: 500; }
      ::slotted(a) { color: var(--sd-color-ink, #1a1a1a); text-decoration: none; }
      ::slotted(a:hover) { color: var(--sd-color-primary, #2563eb); }
      .toggle {
        display: none; font: inherit; cursor: pointer;
        background: transparent; color: var(--sd-color-ink, #1a1a1a);
        border: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 40%, transparent);
        border-radius: var(--sd-radius, 0.5rem);
        padding: var(--sd-space-1, 0.25rem) var(--sd-space-3, 0.75rem);
      }
      @media (max-width: 768px) {
        nav { flex-wrap: wrap; padding: var(--sd-space-3, 0.75rem) var(--sd-space-4, 1rem); }
        .toggle { display: inline-block; }
        .panel { display: none; flex-direction: column; align-items: flex-start; width: 100%; }
        .panel.open { display: flex; }
        .links { flex-direction: column; align-items: flex-start; }
      }
    `
];
O([
  n({ type: Number, attribute: "scroll-threshold" })
], v.prototype, "scrollThreshold", 2);
O([
  n({ type: String, attribute: "menu-label" })
], v.prototype, "menuLabel", 2);
O([
  n({ type: Boolean, reflect: !0 })
], v.prototype, "scrolled", 2);
O([
  x()
], v.prototype, "open", 2);
v = O([
  u("sd-nav")
], v);
var Y = Object.getOwnPropertyDescriptor, Z = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? Y(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = i(r) || r);
  return r;
};
let T = class extends p {
  render() {
    return l`
      <footer>
        <div class="grid">
          <div class="brand">
            <slot name="logo"></slot>
            <slot></slot>
            <div class="social"><slot name="social"></slot></div>
          </div>
          <nav class="nav" part="nav"><slot name="nav"></slot></nav>
        </div>
        <div class="bottom"><slot name="legal"></slot></div>
      </footer>
    `;
  }
};
T.styles = [
  f,
  d`
      :host {
        background: color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 4%, var(--sd-color-surface, #ffffff));
        border-top: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 25%, transparent);
        padding: var(--sd-space-8, 4rem) var(--sd-space-6, 2rem) var(--sd-space-5, 1.5rem);
      }
      .grid {
        max-width: 1200px; margin: 0 auto; display: grid;
        grid-template-columns: 1.2fr 1fr 1fr; gap: var(--sd-space-7, 3rem);
      }
      .brand { display: flex; flex-direction: column; gap: var(--sd-space-4, 1rem); }
      .social { display: flex; gap: var(--sd-space-3, 0.75rem); }
      ::slotted(a) { color: var(--sd-color-ink, #1a1a1a); text-decoration: none; }
      ::slotted(a:hover) { color: var(--sd-color-primary, #2563eb); }
      .nav { display: flex; flex-direction: column; gap: var(--sd-space-3, 0.75rem); }
      .bottom {
        max-width: 1200px; margin: var(--sd-space-6, 2rem) auto 0;
        padding-top: var(--sd-space-4, 1rem);
        border-top: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 25%, transparent);
        display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--sd-space-3, 0.75rem);
        color: var(--sd-color-muted, #6b7280); font-size: 0.875rem;
      }
      @media (max-width: 768px) {
        .grid { grid-template-columns: 1fr; gap: var(--sd-space-5, 1.5rem); }
      }
    `
];
T = Z([
  u("sd-footer")
], T);
var ee = Object.defineProperty, te = Object.getOwnPropertyDescriptor, E = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? te(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = (s ? i(e, a, r) : i(r)) || r);
  return s && r && ee(e, a, r), r;
};
let b = class extends p {
  constructor() {
    super(...arguments), this.acceptLabel = "Accept all", this.rejectLabel = "Essential only", this.bannerLabel = "Cookie consent", this.visible = !1, this.onReset = () => {
      this.visible = !0;
    };
  }
  connectedCallback() {
    super.connectedCallback(), this.visible = W() === null, window.addEventListener(D, this.onReset);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), window.removeEventListener(D, this.onReset);
  }
  choose(t) {
    Q({ analytics: t, marketing: t }), this.visible = !1;
  }
  render() {
    return this.visible ? l`
      <section class="banner" aria-label=${this.bannerLabel} part="banner">
        <div class="inner">
          <div class="text"><slot></slot></div>
          <div class="actions">
            <button class="reject" type="button" @click=${() => this.choose(!1)}>${this.rejectLabel}</button>
            <button class="accept" type="button" @click=${() => this.choose(!0)}>${this.acceptLabel}</button>
          </div>
        </div>
      </section>
    ` : k;
  }
};
b.styles = [
  f,
  d`
      .banner {
        position: fixed; left: 0; right: 0; bottom: 0; z-index: 9999;
        background: var(--sd-color-ink, #1a1a1a); color: var(--sd-color-surface, #ffffff);
        padding: var(--sd-space-4, 1rem) var(--sd-space-5, 1.5rem);
        font-size: 0.875rem; line-height: 1.6;
        box-shadow: 0 -4px 24px color-mix(in srgb, #000000 20%, transparent);
      }
      .inner { max-width: 1120px; margin: 0 auto; display: flex; flex-wrap: wrap; align-items: center; gap: var(--sd-space-4, 1rem); }
      .text { flex: 1 1 24rem; }
      ::slotted(a) { color: var(--sd-color-accent, #93c5fd); }
      .actions { display: flex; flex-wrap: wrap; gap: var(--sd-space-3, 0.75rem); }
      button {
        font: inherit; font-weight: 600; cursor: pointer;
        padding: var(--sd-space-2, 0.5rem) var(--sd-space-5, 1.5rem);
        border-radius: var(--sd-radius, 0.5rem); border: 1px solid transparent;
      }
      button:focus-visible { outline: 2px solid var(--sd-color-accent, #93c5fd); outline-offset: 2px; }
      .accept { background: var(--sd-color-primary, #2563eb); color: #ffffff; }
      .reject { background: transparent; color: inherit; border-color: color-mix(in srgb, currentColor 60%, transparent); }
      @media (max-width: 640px) {
        .inner { flex-direction: column; text-align: center; }
        .actions { justify-content: center; }
      }
    `
];
E([
  n({ type: String, attribute: "accept-label" })
], b.prototype, "acceptLabel", 2);
E([
  n({ type: String, attribute: "reject-label" })
], b.prototype, "rejectLabel", 2);
E([
  n({ type: String, attribute: "banner-label" })
], b.prototype, "bannerLabel", 2);
E([
  x()
], b.prototype, "visible", 2);
b = E([
  u("sd-consent-banner")
], b);
var re = Object.defineProperty, se = Object.getOwnPropertyDescriptor, $ = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? se(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = (s ? i(e, a, r) : i(r)) || r);
  return s && r && re(e, a, r), r;
};
let h = class extends p {
  constructor() {
    super(...arguments), this.variant = "primary", this.size = "md", this.disabled = !1, this.fullWidth = !1;
  }
  render() {
    const t = `btn ${this.variant} ${this.size}${this.fullWidth ? " full" : ""}`;
    return this.href && !this.disabled ? l`<a class=${t} href=${this.href} part="button"><slot></slot></a>` : l`<button class=${t} part="button" ?disabled=${this.disabled}><slot></slot></button>`;
  }
};
h.styles = [
  f,
  d`
      :host { display: inline-block; }
      :host([full-width]) { display: block; }
      .btn {
        display: inline-flex; align-items: center; justify-content: center;
        gap: var(--sd-space-2, 0.5rem);
        font: inherit; font-weight: 600; letter-spacing: 0.02em;
        text-decoration: none; cursor: pointer;
        border: 1px solid transparent;
        border-radius: var(--sd-radius, 0.5rem);
        transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
      }
      .btn:focus-visible { outline: 2px solid var(--sd-color-accent, #2563eb); outline-offset: 2px; }
      .btn:disabled, .btn[aria-disabled="true"] { opacity: 0.5; cursor: not-allowed; }
      .full { width: 100%; }
      .sm { padding: var(--sd-space-1, 0.25rem) var(--sd-space-3, 0.75rem); font-size: 0.875rem; }
      .md { padding: var(--sd-space-2, 0.5rem) var(--sd-space-5, 1.5rem); font-size: 1rem; }
      .lg { padding: var(--sd-space-3, 0.75rem) var(--sd-space-6, 2rem); font-size: 1.125rem; }
      .primary { background: var(--sd-color-primary, #2563eb); color: #ffffff; }
      .primary:hover:not(:disabled) { background: color-mix(in srgb, var(--sd-color-primary, #2563eb) 85%, #000000); }
      .secondary {
        background: var(--sd-color-surface, #ffffff); color: var(--sd-color-primary, #2563eb);
        border-color: color-mix(in srgb, var(--sd-color-primary, #2563eb) 35%, transparent);
      }
      .secondary:hover:not(:disabled) { border-color: var(--sd-color-primary, #2563eb); }
      .outline { background: transparent; color: inherit; border-color: currentColor; }
      .outline:hover:not(:disabled) { background: color-mix(in srgb, currentColor 12%, transparent); }
      .ghost { background: transparent; color: var(--sd-color-muted, #6b7280); }
      .ghost:hover:not(:disabled) { color: var(--sd-color-primary, #2563eb); }
    `
];
$([
  n({ type: String, reflect: !0 })
], h.prototype, "variant", 2);
$([
  n({ type: String, reflect: !0 })
], h.prototype, "size", 2);
$([
  n({ type: String })
], h.prototype, "href", 2);
$([
  n({ type: Boolean, reflect: !0 })
], h.prototype, "disabled", 2);
$([
  n({ type: Boolean, reflect: !0, attribute: "full-width" })
], h.prototype, "fullWidth", 2);
h = $([
  u("sd-button")
], h);
function J() {
  try {
    return typeof window < "u" && typeof window.matchMedia == "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return !1;
  }
}
function ae(t, e, a = { threshold: 0.15 }) {
  if (typeof IntersectionObserver > "u")
    return e(), () => {
    };
  const s = new IntersectionObserver((r) => {
    for (const o of r)
      if (o.isIntersecting) {
        e(), s.disconnect();
        return;
      }
  }, a);
  return s.observe(t), () => s.disconnect();
}
var oe = Object.defineProperty, ie = Object.getOwnPropertyDescriptor, m = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? ie(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = (s ? i(e, a, r) : i(r)) || r);
  return s && r && oe(e, a, r), r;
};
let c = class extends p {
  constructor() {
    super(...arguments), this.tone = "default", this.reveal = !1, this.fullWidth = !1, this.revealed = !0, this.hasHead = !1, this.hasMedia = !1, this.hasItems = !1, this.shown = !1, this.updateSlots = () => {
      this.hasHead = !!this.querySelector(':scope > [slot="eyebrow"], :scope > [slot="title"], :scope > [slot="lead"]'), this.hasMedia = !!this.querySelector(':scope > [slot="media"]'), this.hasItems = !!this.querySelector(':scope > [slot="items"]');
    };
  }
  watch() {
    var t;
    (t = this.stop) == null || t.call(this), this.stop = ae(this, () => {
      this.shown = !0, this.revealed = !0;
    });
  }
  connectedCallback() {
    super.connectedCallback(), this.shown || (this.shown = !this.reveal || J() || typeof IntersectionObserver > "u", this.revealed = this.shown, !this.shown && this.hasUpdated && this.watch()), this.updateSlots();
  }
  firstUpdated() {
    this.shown || this.watch();
  }
  disconnectedCallback() {
    var t;
    super.disconnectedCallback(), (t = this.stop) == null || t.call(this);
  }
  render() {
    const t = [this.tone, this.fullWidth ? "full" : "", this.reveal ? "reveal" : ""].filter(Boolean).join(" ");
    return l`
      <section class=${t} part="section" ?data-revealed=${this.revealed}>
        <div class="inner">
          <div class="layout ${this.hasMedia ? "with-media" : ""}">
            <div class="main">
              <div class="head" ?hidden=${!this.hasHead}>
                <div class="eyebrow"><slot name="eyebrow" @slotchange=${this.updateSlots}></slot></div>
                <div class="title"><slot name="title" @slotchange=${this.updateSlots}></slot></div>
                <div class="lead"><slot name="lead" @slotchange=${this.updateSlots}></slot></div>
              </div>
              <slot></slot>
              <div class="actions"><slot name="actions"></slot></div>
            </div>
            <div class="media" part="media" ?hidden=${!this.hasMedia}><slot name="media" @slotchange=${this.updateSlots}></slot></div>
          </div>
          <div class="items" part="items" ?hidden=${!this.hasItems}><slot name="items" @slotchange=${this.updateSlots}></slot></div>
        </div>
      </section>
    `;
  }
};
c.styles = [
  f,
  d`
      section { padding: var(--sd-space-8, 4rem) var(--sd-space-5, 1.5rem); }
      section:not(.full) > .inner { max-width: 1200px; margin: 0 auto; }
      .default { background: transparent; }
      .muted { background: color-mix(in srgb, var(--sd-color-muted, #6b7280) 10%, var(--sd-color-surface, #ffffff)); }
      .inverse { background: var(--sd-color-ink, #1a1a1a); color: var(--sd-color-surface, #ffffff); }
      .brand { background: var(--sd-color-primary, #2563eb); color: #ffffff; }
      .inverse ::slotted(*), .brand ::slotted(*) { color: inherit; }
      .head[hidden], .media[hidden], .items[hidden] { display: none; }
      .layout { display: grid; gap: var(--sd-space-6, 2rem); }
      @media (min-width: 768px) {
        .layout.with-media { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; }
      }
      .media ::slotted(img), .media ::slotted(video), .media ::slotted(picture) { display: block; width: 100%; height: auto; }
      .items {
        display: grid; gap: var(--sd-space-4, 1rem); margin-top: var(--sd-space-5, 1.5rem);
        grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
      }
      .head { margin-bottom: var(--sd-space-5, 1.5rem); }
      .eyebrow { text-transform: uppercase; letter-spacing: 0.12em; font-size: 0.8125rem; color: var(--sd-color-accent, #2563eb); }
      .inverse .eyebrow, .brand .eyebrow { color: inherit; opacity: 0.8; }
      .lead { font-size: 1.125rem; color: var(--sd-color-muted, #6b7280); }
      .inverse .lead, .brand .lead { color: inherit; opacity: 0.85; }
      .actions { margin-top: var(--sd-space-5, 1.5rem); display: flex; flex-wrap: wrap; gap: var(--sd-space-3, 0.75rem); }
      .reveal { transition: opacity 0.7s ease, transform 0.7s ease; }
      .reveal:not([data-revealed]) { opacity: 0; transform: translateY(1.75rem); }
    `
];
m([
  n({ type: String, reflect: !0 })
], c.prototype, "tone", 2);
m([
  n({ type: Boolean })
], c.prototype, "reveal", 2);
m([
  n({ type: Boolean, attribute: "full-width" })
], c.prototype, "fullWidth", 2);
m([
  x()
], c.prototype, "revealed", 2);
m([
  x()
], c.prototype, "hasHead", 2);
m([
  x()
], c.prototype, "hasMedia", 2);
m([
  x()
], c.prototype, "hasItems", 2);
c = m([
  u("sd-section")
], c);
var ne = Object.defineProperty, le = Object.getOwnPropertyDescriptor, z = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? le(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = (s ? i(e, a, r) : i(r)) || r);
  return s && r && ne(e, a, r), r;
};
let C = class extends p {
  constructor() {
    super(...arguments), this.speed = 30, this.paused = !1, this.recopy = () => {
      var e, a;
      for (const s of this.querySelectorAll(":scope > [data-sd-clone]")) s.remove();
      const t = (e = this.shadowRoot) == null ? void 0 : e.querySelector("slot:not([name])");
      for (const s of (t == null ? void 0 : t.assignedNodes()) ?? []) {
        let r;
        if (s.nodeType === Node.ELEMENT_NODE) r = s.cloneNode(!0);
        else if (s.nodeType === Node.TEXT_NODE && ((a = s.textContent) != null && a.trim()))
          r = document.createElement("span"), r.textContent = s.textContent;
        else continue;
        r.removeAttribute("id"), r.querySelectorAll("[id]").forEach((o) => o.removeAttribute("id")), r.setAttribute("slot", "copy"), r.setAttribute("aria-hidden", "true"), r.setAttribute("inert", ""), r.setAttribute("data-sd-clone", ""), this.appendChild(r);
      }
    };
  }
  connectedCallback() {
    super.connectedCallback(), J() && (this.paused = !0);
  }
  firstUpdated() {
    this.recopy();
  }
  render() {
    return l`
      <div class="wrap" part="marquee">
        <div class="track ${this.paused ? "paused" : ""}" style="animation-duration: ${this.speed}s">
          <div class="group"><slot @slotchange=${this.recopy}></slot></div>
          <div class="group" aria-hidden="true"><slot name="copy"></slot></div>
        </div>
      </div>
    `;
  }
};
C.styles = [
  f,
  d`
      .wrap {
        overflow: hidden; padding: var(--sd-space-3, 0.75rem) 0;
        background: var(--sd-color-primary, #2563eb); color: #ffffff;
        font-family: var(--sd-font-display, inherit); font-size: 1.25rem;
      }
      .track { display: flex; width: max-content; animation: sd-marquee 30s linear infinite; }
      .track.paused { animation-play-state: paused; }
      .group { display: flex; align-items: center; gap: var(--sd-space-6, 2rem); padding-right: var(--sd-space-6, 2rem); white-space: nowrap; }
      @keyframes sd-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
    `
];
z([
  n({ type: Number })
], C.prototype, "speed", 2);
z([
  n({ type: Boolean, reflect: !0 })
], C.prototype, "paused", 2);
C = z([
  u("sd-marquee")
], C);
var de = Object.defineProperty, ce = Object.getOwnPropertyDescriptor, A = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? ce(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = (s ? i(e, a, r) : i(r)) || r);
  return s && r && de(e, a, r), r;
};
let w = class extends p {
  constructor() {
    super(...arguments), this.position = 50, this.beforeLabel = "Before", this.afterLabel = "After";
  }
  onInput(t) {
    this.position = this.clamp(Number(t.target.value));
  }
  clamp(t) {
    return Number.isFinite(t) ? Math.min(100, Math.max(0, t)) : 50;
  }
  render() {
    const t = this.clamp(this.position);
    return l`
      <div class="box" part="container">
        <div class="layer"><slot name="before"></slot></div>
        <div class="layer" style="clip-path: inset(0 ${100 - t}% 0 0)"><slot name="after"></slot></div>
        <div class="divider" style="left: ${t}%"></div>
        <span class="label before" aria-hidden="true">${this.beforeLabel}</span>
        <span class="label after" aria-hidden="true">${this.afterLabel}</span>
        <input type="range" min="0" max="100" .value=${String(t)} @input=${this.onInput}
          aria-label="${this.beforeLabel} / ${this.afterLabel}"
          aria-valuetext="${t}% ${this.beforeLabel}" />
      </div>
    `;
  }
};
w.styles = [
  f,
  d`
      :host { position: relative; user-select: none; -webkit-user-select: none; }
      .box {
        position: relative; width: 100%; aspect-ratio: 4 / 3; overflow: hidden;
        border-radius: var(--sd-radius, 0.5rem);
        box-shadow: 0 20px 40px -20px color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 40%, transparent);
      }
      .layer { position: absolute; inset: 0; }
      ::slotted(img) { width: 100%; height: 100%; object-fit: cover; border-radius: 0; display: block; }
      .divider {
        position: absolute; top: 0; bottom: 0; width: 3px; transform: translateX(-50%);
        background: var(--sd-color-surface, #ffffff); pointer-events: none;
        box-shadow: 0 0 14px color-mix(in srgb, #000000 35%, transparent);
      }
      .label {
        position: absolute; top: var(--sd-space-3, 0.75rem);
        padding: var(--sd-space-1, 0.25rem) var(--sd-space-3, 0.75rem);
        border-radius: 999px; font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase;
        color: #ffffff; pointer-events: none;
      }
      .before { left: var(--sd-space-3, 0.75rem); background: color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 60%, transparent); }
      .after { right: var(--sd-space-3, 0.75rem); background: color-mix(in srgb, var(--sd-color-primary, #2563eb) 85%, transparent); }
      input {
        position: absolute; left: var(--sd-space-3, 0.75rem); right: var(--sd-space-3, 0.75rem);
        bottom: var(--sd-space-3, 0.75rem); width: calc(100% - 2 * var(--sd-space-3, 0.75rem));
        accent-color: var(--sd-color-primary, #2563eb); cursor: ew-resize; z-index: 5;
      }
    `
];
A([
  n({ type: Number })
], w.prototype, "position", 2);
A([
  n({ type: String, attribute: "before-label" })
], w.prototype, "beforeLabel", 2);
A([
  n({ type: String, attribute: "after-label" })
], w.prototype, "afterLabel", 2);
w = A([
  u("sd-before-after")
], w);
var pe = Object.defineProperty, ue = Object.getOwnPropertyDescriptor, L = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? ue(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = (s ? i(e, a, r) : i(r)) || r);
  return s && r && pe(e, a, r), r;
};
let fe = 0, _ = class extends p {
  constructor() {
    super(...arguments), this.open = !1, this.headingLevel = 3, this.uid = ++fe;
  }
  toggle() {
    this.open = !this.open;
  }
  updated(t) {
    t.has("open") && t.get("open") !== void 0 && this.dispatchEvent(new CustomEvent("sd-faq-toggle", { detail: { open: this.open }, bubbles: !0, composed: !0 }));
  }
  render() {
    const t = Math.min(6, Math.max(1, Math.round(this.headingLevel) || 3)), e = `q-${this.uid}`, a = `a-${this.uid}`;
    return l`
      <div class="heading" role="heading" aria-level=${t}>
        <button id=${e} type="button" part="question" aria-expanded=${this.open ? "true" : "false"}
          aria-controls=${a} @click=${() => this.toggle()}>
          <slot name="question"></slot>
          <svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
      <div id=${a} class="answer" part="answer" role="region" aria-labelledby=${e} ?hidden=${!this.open}>
        <slot></slot>
      </div>
    `;
  }
};
_.styles = [
  f,
  d`
      :host { display: block; border-bottom: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 30%, transparent); }
      .heading { margin: 0; }
      button {
        display: flex; width: 100%; align-items: center; justify-content: space-between;
        gap: var(--sd-space-4, 1rem);
        padding: var(--sd-space-4, 1rem) 0;
        background: transparent; border: 0; cursor: pointer; text-align: start;
        font: inherit; font-family: var(--sd-font-display, inherit); font-weight: 600;
        color: var(--sd-color-ink, #1a1a1a);
      }
      button:hover { color: var(--sd-color-primary, #2563eb); }
      button:focus-visible { outline: 2px solid var(--sd-color-accent, #2563eb); outline-offset: 2px; border-radius: var(--sd-radius, 0.5rem); }
      .icon { flex: none; width: 1em; height: 1em; transition: transform 0.2s ease; }
      :host([open]) .icon { transform: rotate(180deg); }
      .answer { padding: 0 0 var(--sd-space-4, 1rem); color: var(--sd-color-muted, #6b7280); }
      .answer[hidden] { display: none; }
      @media (prefers-reduced-motion: reduce) { .icon { transition: none; } }
    `
];
L([
  n({ type: Boolean, reflect: !0 })
], _.prototype, "open", 2);
L([
  n({ type: Number, attribute: "heading-level" })
], _.prototype, "headingLevel", 2);
_ = L([
  u("sd-faq-item")
], _);
let I = class extends p {
  constructor() {
    super(...arguments), this.single = !1, this.onToggle = (t) => {
      var a;
      if (!this.single || !((a = t.detail) != null && a.open)) return;
      const e = t.target;
      if (e.closest("sd-faq") === this)
        for (const s of this.mine()) s !== e && (s.open = !1);
    }, this.normalise = () => {
      if (!this.single) return;
      const t = this.mine().filter((e) => e.open);
      for (const e of t.slice(1)) e.open = !1;
    };
  }
  mine() {
    return [...this.querySelectorAll("sd-faq-item")].filter((t) => t.closest("sd-faq") === this);
  }
  connectedCallback() {
    super.connectedCallback(), this.addEventListener("sd-faq-toggle", this.onToggle);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this.removeEventListener("sd-faq-toggle", this.onToggle);
  }
  updated(t) {
    t.has("single") && this.normalise();
  }
  render() {
    return l`<slot @slotchange=${this.normalise}></slot>`;
  }
};
I.styles = [f, d`:host { display: block; font-family: var(--sd-font-body, inherit); }`];
L([
  n({ type: Boolean })
], I.prototype, "single", 2);
I = L([
  u("sd-faq")
], I);
var he = Object.defineProperty, me = Object.getOwnPropertyDescriptor, P = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? me(e, a) : e, o = t.length - 1, i; o >= 0; o--)
    (i = t[o]) && (r = (s ? i(e, a, r) : i(r)) || r);
  return s && r && he(e, a, r), r;
};
const ve = l`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
  <rect x="7" y="2.5" width="10" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <circle cx="12" cy="18.5" r="1" fill="currentColor"/></svg>`, be = l`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
  <path d="M7 4.5v15l12-7.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
let g = class extends p {
  constructor() {
    super(...arguments), this.iosHref = "", this.androidHref = "", this.iosLabel = "Download on the App Store", this.androidLabel = "Get it on Google Play";
  }
  badge(t, e, a, s) {
    const r = (t ?? "").trim(), o = /^(javascript|data|vbscript):/i.test(r.replace(/[\u0000-\u0020]/g, ""));
    return r && !o ? l`<a part=${s} href=${r} rel="noopener">${a}<span>${e}</span></a>` : k;
  }
  render() {
    const t = this.badge(this.iosHref, this.iosLabel, ve, "ios"), e = this.badge(this.androidHref, this.androidLabel, be, "android");
    return t === k && e === k ? k : l`<div class="row">${t}${e}</div>`;
  }
};
g.styles = [
  f,
  d`
      :host { display: block; }
      .row { display: flex; flex-wrap: wrap; gap: var(--sd-space-3, 0.75rem); }
      a {
        display: inline-flex; align-items: center; gap: var(--sd-space-2, 0.5rem);
        padding: var(--sd-space-2, 0.5rem) var(--sd-space-4, 1rem);
        background: var(--sd-color-ink, #1a1a1a); color: var(--sd-color-surface, #ffffff);
        border: 1px solid color-mix(in srgb, var(--sd-color-surface, #ffffff) 30%, var(--sd-color-ink, #1a1a1a));
        border-radius: var(--sd-radius, 0.5rem);
        font-family: var(--sd-font-body, inherit); font-weight: 600; text-decoration: none;
      }
      a:hover { background: color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 85%, var(--sd-color-primary, #2563eb)); }
      a:focus-visible { outline: 2px solid var(--sd-color-accent, #2563eb); outline-offset: 2px; }
    `
];
P([
  n({ type: String, attribute: "ios-href" })
], g.prototype, "iosHref", 2);
P([
  n({ type: String, attribute: "android-href" })
], g.prototype, "androidHref", 2);
P([
  n({ type: String, attribute: "ios-label" })
], g.prototype, "iosLabel", 2);
P([
  n({ type: String, attribute: "android-label" })
], g.prototype, "androidLabel", 2);
g = P([
  u("sd-store-badges")
], g);
export {
  Oe as APP_CONFIG,
  ke as ARTICLES,
  $e as CASE_STUDIES,
  _e as CHANGELOG,
  xe as COURSES,
  Ee as GqlController,
  N as GqlError,
  Se as PRICING_PLANS,
  w as SdBeforeAfter,
  h as SdButton,
  b as SdConsentBanner,
  I as SdFaq,
  _ as SdFaqItem,
  T as SdFooter,
  C as SdMarquee,
  v as SdNav,
  c as SdSection,
  g as SdStoreBadges,
  Ce as TESTIMONIALS,
  ye as clearGqlCache,
  we as gql,
  Le as hasConsent,
  R as readConfig,
  W as readConsent,
  Pe as resetConsent,
  f as sdBaseStyles,
  Q as writeConsent
};
