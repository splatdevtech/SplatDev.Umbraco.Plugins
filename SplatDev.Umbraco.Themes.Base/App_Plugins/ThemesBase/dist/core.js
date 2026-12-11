import { i as d, n as i, r as A, a as c, b as l, t as p, A as k } from "./chunks/state-CxhrYE5D.js";
const u = d`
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
class D extends Error {
  constructor(e, o = {}) {
    super(e), this.name = "GqlError", this.code = o.code, this.status = o.status;
  }
}
function R(t = document.documentElement) {
  return {
    endpoint: t.getAttribute("data-sd-graphql") || "/graphql",
    culture: t.getAttribute("data-sd-culture") || t.getAttribute("lang") || ""
  };
}
const y = /* @__PURE__ */ new Map();
function we() {
  y.clear();
}
function xe(t, e, o = {}) {
  const s = o.config ?? R(), r = { ...e };
  r.culture === void 0 && s.culture && (r.culture = s.culture);
  const a = `${s.endpoint}|${s.culture}|${t}|${JSON.stringify(r)}`, n = y.get(a);
  if (n) return n;
  const K = o.fetchImpl ?? fetch;
  let N = y.get(a);
  if (!N) {
    const P = (async () => {
      var M, U;
      const g = await K(s.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: t, variables: r })
      });
      if (!g.ok) throw new D(`GraphQL request failed (${g.status})`, { status: g.status });
      let q;
      try {
        q = await g.json();
      } catch {
        throw new D("GraphQL response was not valid JSON", { status: g.status });
      }
      if ((M = q.errors) != null && M.length) {
        const G = q.errors[0];
        throw new D(G.message ?? "GraphQL error", { code: (U = G.extensions) == null ? void 0 : U.code, status: g.status });
      }
      return q.data;
    })();
    N = P, y.set(a, P), P.catch(() => {
      y.get(a) === P && y.delete(a);
    });
  }
  return Q(N, o.signal);
}
function Q(t, e) {
  return e ? e.aborted ? Promise.reject(new DOMException("Aborted", "AbortError")) : new Promise((o, s) => {
    const r = () => s(new DOMException("Aborted", "AbortError"));
    e.addEventListener("abort", r, { once: !0 }), t.then(o, s).finally(() => e.removeEventListener("abort", r));
  }) : t;
}
const $e = `query Courses($category: String, $first: Int, $skip: Int, $culture: String) {
  courses(category: $category, first: $first, skip: $skip, culture: $culture) {
    key name url category summary imageUrl startDate durationHours format classSize seatsLeft enrolUrl
  }
}`, ke = `query CaseStudies($industry: String, $first: Int, $skip: Int, $culture: String) {
  caseStudies(industry: $industry, first: $first, skip: $skip, culture: $culture) {
    key name url industry summary imageUrl
  }
}`, Se = `query Articles($first: Int, $skip: Int, $culture: String) {
  articles(first: $first, skip: $skip, culture: $culture) {
    key name url summary imageUrl publishDate
  }
}`, Ce = `query PricingPlans($culture: String) {
  pricingPlans(culture: $culture) {
    key name description monthlyPrice yearlyPrice currency features isPopular ctaText ctaUrl sortOrder
  }
}`, _e = `query Testimonials($kind: String, $first: Int, $skip: Int, $culture: String) {
  testimonials(kind: $kind, first: $first, skip: $skip, culture: $culture) {
    key quote authorName authorRole kind photoUrl
  }
}`, Oe = `query Changelog($first: Int, $skip: Int, $culture: String) {
  changelog(first: $first, skip: $skip, culture: $culture) {
    key version title body releaseDate
  }
}`, Ee = `query AppConfig($culture: String) {
  appConfig(culture: $culture) {
    iosStoreUrl androidStoreUrl minimumIosVersion minimumAndroidVersion featureFlags
  }
}`;
class Le {
  constructor(e, o) {
    this.host = e, this.run = o, this.status = "idle", e.addController(this);
  }
  hostConnected() {
    this.refresh();
  }
  hostDisconnected() {
    var e;
    (e = this.abort) == null || e.abort();
  }
  async refresh() {
    var o;
    (o = this.abort) == null || o.abort();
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
const B = "sd-consent", F = "sd-consent-change", T = "sd-consent-reset";
function W() {
  try {
    const t = window.localStorage.getItem(B);
    if (!t) return null;
    const e = JSON.parse(t);
    return !e || typeof e != "object" || e.v !== 1 || typeof e.analytics != "boolean" || typeof e.marketing != "boolean" ? null : { v: 1, analytics: e.analytics, marketing: e.marketing, at: String(e.at ?? "") };
  } catch {
    return null;
  }
}
function Pe(t) {
  const e = W();
  return e ? e[t] === !0 : !1;
}
function V(t) {
  const e = {
    v: 1,
    analytics: t.analytics,
    marketing: t.marketing,
    at: (/* @__PURE__ */ new Date()).toISOString()
  };
  try {
    window.localStorage.setItem(B, JSON.stringify(e));
  } catch {
  }
  return window.dispatchEvent(
    new CustomEvent(F, { detail: { analytics: e.analytics, marketing: e.marketing } })
  ), e;
}
function qe() {
  try {
    window.localStorage.removeItem(B);
  } catch {
  }
  window.dispatchEvent(new CustomEvent(F, { detail: { analytics: !1, marketing: !1 } })), window.dispatchEvent(new CustomEvent(T));
}
var X = Object.defineProperty, Y = Object.getOwnPropertyDescriptor, _ = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? Y(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = (s ? n(e, o, r) : n(r)) || r);
  return s && r && X(e, o, r), r;
};
let v = class extends c {
  constructor() {
    super(...arguments), this.scrollThreshold = 50, this.menuLabel = "Menu", this.scrolled = !1, this.open = !1, this.onScroll = () => {
      this.scrolled = window.scrollY > this.scrollThreshold;
    }, this.onKey = (t) => {
      var e, o;
      t.key === "Escape" && this.open && (this.open = !1, (o = (e = this.shadowRoot) == null ? void 0 : e.querySelector(".toggle")) == null || o.focus());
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
  u,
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
_([
  i({ type: Number, attribute: "scroll-threshold" })
], v.prototype, "scrollThreshold", 2);
_([
  i({ type: String, attribute: "menu-label" })
], v.prototype, "menuLabel", 2);
_([
  i({ type: Boolean, reflect: !0 })
], v.prototype, "scrolled", 2);
_([
  A()
], v.prototype, "open", 2);
v = _([
  p("sd-nav")
], v);
var Z = Object.getOwnPropertyDescriptor, ee = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? Z(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = n(r) || r);
  return r;
};
let z = class extends c {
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
z.styles = [
  u,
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
z = ee([
  p("sd-footer")
], z);
var te = Object.defineProperty, re = Object.getOwnPropertyDescriptor, O = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? re(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = (s ? n(e, o, r) : n(r)) || r);
  return s && r && te(e, o, r), r;
};
let b = class extends c {
  constructor() {
    super(...arguments), this.acceptLabel = "Accept all", this.rejectLabel = "Essential only", this.bannerLabel = "Cookie consent", this.visible = !1, this.onReset = () => {
      this.visible = !0;
    };
  }
  connectedCallback() {
    super.connectedCallback(), this.visible = W() === null, window.addEventListener(T, this.onReset);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), window.removeEventListener(T, this.onReset);
  }
  choose(t) {
    V({ analytics: t, marketing: t }), this.visible = !1;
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
  u,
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
O([
  i({ type: String, attribute: "accept-label" })
], b.prototype, "acceptLabel", 2);
O([
  i({ type: String, attribute: "reject-label" })
], b.prototype, "rejectLabel", 2);
O([
  i({ type: String, attribute: "banner-label" })
], b.prototype, "bannerLabel", 2);
O([
  A()
], b.prototype, "visible", 2);
b = O([
  p("sd-consent-banner")
], b);
var se = Object.defineProperty, oe = Object.getOwnPropertyDescriptor, x = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? oe(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = (s ? n(e, o, r) : n(r)) || r);
  return s && r && se(e, o, r), r;
};
let f = class extends c {
  constructor() {
    super(...arguments), this.variant = "primary", this.size = "md", this.disabled = !1, this.fullWidth = !1;
  }
  render() {
    const t = `btn ${this.variant} ${this.size}${this.fullWidth ? " full" : ""}`;
    return this.href && !this.disabled ? l`<a class=${t} href=${this.href} part="button"><slot></slot></a>` : l`<button class=${t} part="button" ?disabled=${this.disabled}><slot></slot></button>`;
  }
};
f.styles = [
  u,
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
x([
  i({ type: String, reflect: !0 })
], f.prototype, "variant", 2);
x([
  i({ type: String, reflect: !0 })
], f.prototype, "size", 2);
x([
  i({ type: String })
], f.prototype, "href", 2);
x([
  i({ type: Boolean, reflect: !0 })
], f.prototype, "disabled", 2);
x([
  i({ type: Boolean, reflect: !0, attribute: "full-width" })
], f.prototype, "fullWidth", 2);
f = x([
  p("sd-button")
], f);
function J() {
  try {
    return typeof window < "u" && typeof window.matchMedia == "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return !1;
  }
}
function ae(t, e, o = { threshold: 0.15 }) {
  if (typeof IntersectionObserver > "u")
    return e(), () => {
    };
  const s = new IntersectionObserver((r) => {
    for (const a of r)
      if (a.isIntersecting) {
        e(), s.disconnect();
        return;
      }
  }, o);
  return s.observe(t), () => s.disconnect();
}
var ne = Object.defineProperty, ie = Object.getOwnPropertyDescriptor, $ = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? ie(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = (s ? n(e, o, r) : n(r)) || r);
  return s && r && ne(e, o, r), r;
};
let h = class extends c {
  constructor() {
    super(...arguments), this.tone = "default", this.reveal = !1, this.fullWidth = !1, this.revealed = !0, this.hasHead = !1, this.shown = !1, this.updateHead = () => {
      this.hasHead = !!this.querySelector(':scope > [slot="eyebrow"], :scope > [slot="title"], :scope > [slot="lead"]');
    };
  }
  watch() {
    var t;
    (t = this.stop) == null || t.call(this), this.stop = ae(this, () => {
      this.shown = !0, this.revealed = !0;
    });
  }
  connectedCallback() {
    super.connectedCallback(), this.shown || (this.shown = !this.reveal || J() || typeof IntersectionObserver > "u", this.revealed = this.shown, !this.shown && this.hasUpdated && this.watch()), this.updateHead();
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
          <div class="head" ?hidden=${!this.hasHead}>
            <div class="eyebrow"><slot name="eyebrow" @slotchange=${this.updateHead}></slot></div>
            <div class="title"><slot name="title" @slotchange=${this.updateHead}></slot></div>
            <div class="lead"><slot name="lead" @slotchange=${this.updateHead}></slot></div>
          </div>
          <slot></slot>
          <div class="actions"><slot name="actions"></slot></div>
        </div>
      </section>
    `;
  }
};
h.styles = [
  u,
  d`
      section { padding: var(--sd-space-8, 4rem) var(--sd-space-5, 1.5rem); }
      section:not(.full) > .inner { max-width: 1200px; margin: 0 auto; }
      .default { background: transparent; }
      .muted { background: color-mix(in srgb, var(--sd-color-muted, #6b7280) 10%, var(--sd-color-surface, #ffffff)); }
      .inverse { background: var(--sd-color-ink, #1a1a1a); color: var(--sd-color-surface, #ffffff); }
      .brand { background: var(--sd-color-primary, #2563eb); color: #ffffff; }
      .inverse ::slotted(*), .brand ::slotted(*) { color: inherit; }
      .head[hidden] { display: none; }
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
$([
  i({ type: String, reflect: !0 })
], h.prototype, "tone", 2);
$([
  i({ type: Boolean })
], h.prototype, "reveal", 2);
$([
  i({ type: Boolean, attribute: "full-width" })
], h.prototype, "fullWidth", 2);
$([
  A()
], h.prototype, "revealed", 2);
$([
  A()
], h.prototype, "hasHead", 2);
h = $([
  p("sd-section")
], h);
var le = Object.defineProperty, de = Object.getOwnPropertyDescriptor, H = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? de(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = (s ? n(e, o, r) : n(r)) || r);
  return s && r && le(e, o, r), r;
};
let S = class extends c {
  constructor() {
    super(...arguments), this.speed = 30, this.paused = !1, this.recopy = () => {
      var e, o;
      for (const s of this.querySelectorAll(":scope > [data-sd-clone]")) s.remove();
      const t = (e = this.shadowRoot) == null ? void 0 : e.querySelector("slot:not([name])");
      for (const s of (t == null ? void 0 : t.assignedNodes()) ?? []) {
        let r;
        if (s.nodeType === Node.ELEMENT_NODE) r = s.cloneNode(!0);
        else if (s.nodeType === Node.TEXT_NODE && ((o = s.textContent) != null && o.trim()))
          r = document.createElement("span"), r.textContent = s.textContent;
        else continue;
        r.removeAttribute("id"), r.querySelectorAll("[id]").forEach((a) => a.removeAttribute("id")), r.setAttribute("slot", "copy"), r.setAttribute("aria-hidden", "true"), r.setAttribute("inert", ""), r.setAttribute("data-sd-clone", ""), this.appendChild(r);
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
S.styles = [
  u,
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
H([
  i({ type: Number })
], S.prototype, "speed", 2);
H([
  i({ type: Boolean, reflect: !0 })
], S.prototype, "paused", 2);
S = H([
  p("sd-marquee")
], S);
var ce = Object.defineProperty, pe = Object.getOwnPropertyDescriptor, I = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? pe(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = (s ? n(e, o, r) : n(r)) || r);
  return s && r && ce(e, o, r), r;
};
let w = class extends c {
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
  u,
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
I([
  i({ type: Number })
], w.prototype, "position", 2);
I([
  i({ type: String, attribute: "before-label" })
], w.prototype, "beforeLabel", 2);
I([
  i({ type: String, attribute: "after-label" })
], w.prototype, "afterLabel", 2);
w = I([
  p("sd-before-after")
], w);
var ue = Object.defineProperty, fe = Object.getOwnPropertyDescriptor, E = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? fe(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = (s ? n(e, o, r) : n(r)) || r);
  return s && r && ue(e, o, r), r;
};
let he = 0, C = class extends c {
  constructor() {
    super(...arguments), this.open = !1, this.headingLevel = 3, this.uid = ++he;
  }
  toggle() {
    this.open = !this.open;
  }
  updated(t) {
    t.has("open") && t.get("open") !== void 0 && this.dispatchEvent(new CustomEvent("sd-faq-toggle", { detail: { open: this.open }, bubbles: !0, composed: !0 }));
  }
  render() {
    const t = Math.min(6, Math.max(1, Math.round(this.headingLevel) || 3)), e = `q-${this.uid}`, o = `a-${this.uid}`;
    return l`
      <div class="heading" role="heading" aria-level=${t}>
        <button id=${e} type="button" part="question" aria-expanded=${this.open ? "true" : "false"}
          aria-controls=${o} @click=${() => this.toggle()}>
          <slot name="question"></slot>
          <svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
      <div id=${o} class="answer" part="answer" role="region" aria-labelledby=${e} ?hidden=${!this.open}>
        <slot></slot>
      </div>
    `;
  }
};
C.styles = [
  u,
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
E([
  i({ type: Boolean, reflect: !0 })
], C.prototype, "open", 2);
E([
  i({ type: Number, attribute: "heading-level" })
], C.prototype, "headingLevel", 2);
C = E([
  p("sd-faq-item")
], C);
let j = class extends c {
  constructor() {
    super(...arguments), this.single = !1, this.onToggle = (t) => {
      var o;
      if (!this.single || !((o = t.detail) != null && o.open)) return;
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
j.styles = [u, d`:host { display: block; font-family: var(--sd-font-body, inherit); }`];
E([
  i({ type: Boolean })
], j.prototype, "single", 2);
j = E([
  p("sd-faq")
], j);
var ve = Object.defineProperty, be = Object.getOwnPropertyDescriptor, L = (t, e, o, s) => {
  for (var r = s > 1 ? void 0 : s ? be(e, o) : e, a = t.length - 1, n; a >= 0; a--)
    (n = t[a]) && (r = (s ? n(e, o, r) : n(r)) || r);
  return s && r && ve(e, o, r), r;
};
const me = l`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
  <rect x="7" y="2.5" width="10" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <circle cx="12" cy="18.5" r="1" fill="currentColor"/></svg>`, ge = l`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
  <path d="M7 4.5v15l12-7.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
let m = class extends c {
  constructor() {
    super(...arguments), this.iosHref = "", this.androidHref = "", this.iosLabel = "Download on the App Store", this.androidLabel = "Get it on Google Play";
  }
  badge(t, e, o, s) {
    const r = (t ?? "").trim(), a = /^(javascript|data|vbscript):/i.test(r.replace(/[\u0000-\u0020]/g, ""));
    return r && !a ? l`<a part=${s} href=${r} rel="noopener">${o}<span>${e}</span></a>` : k;
  }
  render() {
    const t = this.badge(this.iosHref, this.iosLabel, me, "ios"), e = this.badge(this.androidHref, this.androidLabel, ge, "android");
    return t === k && e === k ? k : l`<div class="row">${t}${e}</div>`;
  }
};
m.styles = [
  u,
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
L([
  i({ type: String, attribute: "ios-href" })
], m.prototype, "iosHref", 2);
L([
  i({ type: String, attribute: "android-href" })
], m.prototype, "androidHref", 2);
L([
  i({ type: String, attribute: "ios-label" })
], m.prototype, "iosLabel", 2);
L([
  i({ type: String, attribute: "android-label" })
], m.prototype, "androidLabel", 2);
m = L([
  p("sd-store-badges")
], m);
export {
  Ee as APP_CONFIG,
  Se as ARTICLES,
  ke as CASE_STUDIES,
  Oe as CHANGELOG,
  $e as COURSES,
  Le as GqlController,
  D as GqlError,
  Ce as PRICING_PLANS,
  w as SdBeforeAfter,
  f as SdButton,
  b as SdConsentBanner,
  j as SdFaq,
  C as SdFaqItem,
  z as SdFooter,
  S as SdMarquee,
  v as SdNav,
  h as SdSection,
  m as SdStoreBadges,
  _e as TESTIMONIALS,
  we as clearGqlCache,
  xe as gql,
  Pe as hasConsent,
  R as readConfig,
  W as readConsent,
  qe as resetConsent,
  u as sdBaseStyles,
  V as writeConsent
};
