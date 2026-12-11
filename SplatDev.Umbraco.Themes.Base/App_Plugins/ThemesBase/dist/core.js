import { i as p, n as i, r as _, a as h, b as l, t as v, A as H } from "./chunks/state-CxhrYE5D.js";
const b = p`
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
class P extends Error {
  constructor(e, a = {}) {
    super(e), this.name = "GqlError", this.code = a.code, this.status = a.status;
  }
}
function z(r = document.documentElement) {
  return {
    endpoint: r.getAttribute("data-sd-graphql") || "/graphql",
    culture: r.getAttribute("data-sd-culture") || r.getAttribute("lang") || ""
  };
}
const g = /* @__PURE__ */ new Map();
function le() {
  g.clear();
}
function ce(r, e, a = {}) {
  const s = a.config ?? z(), t = { ...e };
  t.culture === void 0 && s.culture && (t.culture = s.culture);
  const o = `${s.endpoint}|${s.culture}|${r}|${JSON.stringify(t)}`, n = g.get(o);
  if (n) return n;
  const M = a.fetchImpl ?? fetch;
  let L = g.get(o);
  if (!L) {
    const C = (async () => {
      var q, D;
      const m = await M(s.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: r, variables: t })
      });
      if (!m.ok) throw new P(`GraphQL request failed (${m.status})`, { status: m.status });
      let O;
      try {
        O = await m.json();
      } catch {
        throw new P("GraphQL response was not valid JSON", { status: m.status });
      }
      if ((q = O.errors) != null && q.length) {
        const T = O.errors[0];
        throw new P(T.message ?? "GraphQL error", { code: (D = T.extensions) == null ? void 0 : D.code, status: m.status });
      }
      return O.data;
    })();
    L = C, g.set(o, C), C.catch(() => {
      g.get(o) === C && g.delete(o);
    });
  }
  return R(L, a.signal);
}
function R(r, e) {
  return e ? e.aborted ? Promise.reject(new DOMException("Aborted", "AbortError")) : new Promise((a, s) => {
    const t = () => s(new DOMException("Aborted", "AbortError"));
    e.addEventListener("abort", t, { once: !0 }), r.then(a, s).finally(() => e.removeEventListener("abort", t));
  }) : r;
}
const de = `query Courses($category: String, $first: Int, $skip: Int, $culture: String) {
  courses(category: $category, first: $first, skip: $skip, culture: $culture) {
    key name url category summary imageUrl startDate durationHours format classSize seatsLeft enrolUrl
  }
}`, pe = `query CaseStudies($industry: String, $first: Int, $skip: Int, $culture: String) {
  caseStudies(industry: $industry, first: $first, skip: $skip, culture: $culture) {
    key name url industry summary imageUrl
  }
}`, ue = `query Articles($first: Int, $skip: Int, $culture: String) {
  articles(first: $first, skip: $skip, culture: $culture) {
    key name url summary imageUrl publishDate
  }
}`, fe = `query PricingPlans($culture: String) {
  pricingPlans(culture: $culture) {
    key name description monthlyPrice yearlyPrice currency features isPopular ctaText ctaUrl sortOrder
  }
}`, he = `query Testimonials($kind: String, $first: Int, $skip: Int, $culture: String) {
  testimonials(kind: $kind, first: $first, skip: $skip, culture: $culture) {
    key quote authorName authorRole kind photoUrl
  }
}`, ve = `query Changelog($first: Int, $skip: Int, $culture: String) {
  changelog(first: $first, skip: $skip, culture: $culture) {
    key version title body releaseDate
  }
}`, be = `query AppConfig($culture: String) {
  appConfig(culture: $culture) {
    iosStoreUrl androidStoreUrl minimumIosVersion minimumAndroidVersion featureFlags
  }
}`;
class me {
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
      const s = await this.run(z(), e.signal);
      if (e.signal.aborted) return;
      this.value = s, this.error = void 0, this.status = "done";
    } catch (s) {
      if (e.signal.aborted) return;
      this.error = s, this.status = "error", console.warn("[splatdev-themes] GraphQL request failed; keeping server-rendered content.", s);
    }
    this.host.requestUpdate();
  }
}
const j = "sd-consent", U = "sd-consent-change", N = "sd-consent-reset";
function B() {
  try {
    const r = window.localStorage.getItem(j);
    if (!r) return null;
    const e = JSON.parse(r);
    return !e || typeof e != "object" || e.v !== 1 || typeof e.analytics != "boolean" || typeof e.marketing != "boolean" ? null : { v: 1, analytics: e.analytics, marketing: e.marketing, at: String(e.at ?? "") };
  } catch {
    return null;
  }
}
function ge(r) {
  const e = B();
  return e ? e[r] === !0 : !1;
}
function W(r) {
  const e = {
    v: 1,
    analytics: r.analytics,
    marketing: r.marketing,
    at: (/* @__PURE__ */ new Date()).toISOString()
  };
  try {
    window.localStorage.setItem(j, JSON.stringify(e));
  } catch {
  }
  return window.dispatchEvent(
    new CustomEvent(U, { detail: { analytics: e.analytics, marketing: e.marketing } })
  ), e;
}
function ye() {
  try {
    window.localStorage.removeItem(j);
  } catch {
  }
  window.dispatchEvent(new CustomEvent(U, { detail: { analytics: !1, marketing: !1 } })), window.dispatchEvent(new CustomEvent(N));
}
var F = Object.defineProperty, J = Object.getOwnPropertyDescriptor, k = (r, e, a, s) => {
  for (var t = s > 1 ? void 0 : s ? J(e, a) : e, o = r.length - 1, n; o >= 0; o--)
    (n = r[o]) && (t = (s ? n(e, a, t) : n(t)) || t);
  return s && t && F(e, a, t), t;
};
let u = class extends h {
  constructor() {
    super(...arguments), this.scrollThreshold = 50, this.menuLabel = "Menu", this.scrolled = !1, this.open = !1, this.onScroll = () => {
      this.scrolled = window.scrollY > this.scrollThreshold;
    }, this.onKey = (r) => {
      var e, a;
      r.key === "Escape" && this.open && (this.open = !1, (a = (e = this.shadowRoot) == null ? void 0 : e.querySelector(".toggle")) == null || a.focus());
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
u.styles = [
  b,
  p`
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
k([
  i({ type: Number, attribute: "scroll-threshold" })
], u.prototype, "scrollThreshold", 2);
k([
  i({ type: String, attribute: "menu-label" })
], u.prototype, "menuLabel", 2);
k([
  i({ type: Boolean, reflect: !0 })
], u.prototype, "scrolled", 2);
k([
  _()
], u.prototype, "open", 2);
u = k([
  v("sd-nav")
], u);
var K = Object.getOwnPropertyDescriptor, Q = (r, e, a, s) => {
  for (var t = s > 1 ? void 0 : s ? K(e, a) : e, o = r.length - 1, n; o >= 0; o--)
    (n = r[o]) && (t = n(t) || t);
  return t;
};
let A = class extends h {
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
A.styles = [
  b,
  p`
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
A = Q([
  v("sd-footer")
], A);
var V = Object.defineProperty, X = Object.getOwnPropertyDescriptor, S = (r, e, a, s) => {
  for (var t = s > 1 ? void 0 : s ? X(e, a) : e, o = r.length - 1, n; o >= 0; o--)
    (n = r[o]) && (t = (s ? n(e, a, t) : n(t)) || t);
  return s && t && V(e, a, t), t;
};
let f = class extends h {
  constructor() {
    super(...arguments), this.acceptLabel = "Accept all", this.rejectLabel = "Essential only", this.bannerLabel = "Cookie consent", this.visible = !1, this.onReset = () => {
      this.visible = !0;
    };
  }
  connectedCallback() {
    super.connectedCallback(), this.visible = B() === null, window.addEventListener(N, this.onReset);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), window.removeEventListener(N, this.onReset);
  }
  choose(r) {
    W({ analytics: r, marketing: r }), this.visible = !1;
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
    ` : H;
  }
};
f.styles = [
  b,
  p`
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
S([
  i({ type: String, attribute: "accept-label" })
], f.prototype, "acceptLabel", 2);
S([
  i({ type: String, attribute: "reject-label" })
], f.prototype, "rejectLabel", 2);
S([
  i({ type: String, attribute: "banner-label" })
], f.prototype, "bannerLabel", 2);
S([
  _()
], f.prototype, "visible", 2);
f = S([
  v("sd-consent-banner")
], f);
var Y = Object.defineProperty, Z = Object.getOwnPropertyDescriptor, w = (r, e, a, s) => {
  for (var t = s > 1 ? void 0 : s ? Z(e, a) : e, o = r.length - 1, n; o >= 0; o--)
    (n = r[o]) && (t = (s ? n(e, a, t) : n(t)) || t);
  return s && t && Y(e, a, t), t;
};
let c = class extends h {
  constructor() {
    super(...arguments), this.variant = "primary", this.size = "md", this.disabled = !1, this.fullWidth = !1;
  }
  render() {
    const r = `btn ${this.variant} ${this.size}${this.fullWidth ? " full" : ""}`;
    return this.href && !this.disabled ? l`<a class=${r} href=${this.href} part="button"><slot></slot></a>` : l`<button class=${r} part="button" ?disabled=${this.disabled}><slot></slot></button>`;
  }
};
c.styles = [
  b,
  p`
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
w([
  i({ type: String, reflect: !0 })
], c.prototype, "variant", 2);
w([
  i({ type: String, reflect: !0 })
], c.prototype, "size", 2);
w([
  i({ type: String })
], c.prototype, "href", 2);
w([
  i({ type: Boolean, reflect: !0 })
], c.prototype, "disabled", 2);
w([
  i({ type: Boolean, reflect: !0, attribute: "full-width" })
], c.prototype, "fullWidth", 2);
c = w([
  v("sd-button")
], c);
function G() {
  try {
    return typeof window < "u" && typeof window.matchMedia == "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return !1;
  }
}
function ee(r, e, a = { threshold: 0.15 }) {
  if (typeof IntersectionObserver > "u")
    return e(), () => {
    };
  const s = new IntersectionObserver((t) => {
    for (const o of t)
      if (o.isIntersecting) {
        e(), s.disconnect();
        return;
      }
  }, a);
  return s.observe(r), () => s.disconnect();
}
var te = Object.defineProperty, re = Object.getOwnPropertyDescriptor, x = (r, e, a, s) => {
  for (var t = s > 1 ? void 0 : s ? re(e, a) : e, o = r.length - 1, n; o >= 0; o--)
    (n = r[o]) && (t = (s ? n(e, a, t) : n(t)) || t);
  return s && t && te(e, a, t), t;
};
let d = class extends h {
  constructor() {
    super(...arguments), this.tone = "default", this.reveal = !1, this.fullWidth = !1, this.revealed = !0, this.hasHead = !1, this.shown = !1, this.updateHead = () => {
      this.hasHead = !!this.querySelector(':scope > [slot="eyebrow"], :scope > [slot="title"], :scope > [slot="lead"]');
    };
  }
  watch() {
    var r;
    (r = this.stop) == null || r.call(this), this.stop = ee(this, () => {
      this.shown = !0, this.revealed = !0;
    });
  }
  connectedCallback() {
    super.connectedCallback(), this.shown || (this.shown = !this.reveal || G() || typeof IntersectionObserver > "u", this.revealed = this.shown, !this.shown && this.hasUpdated && this.watch()), this.updateHead();
  }
  firstUpdated() {
    this.shown || this.watch();
  }
  disconnectedCallback() {
    var r;
    super.disconnectedCallback(), (r = this.stop) == null || r.call(this);
  }
  render() {
    const r = [this.tone, this.fullWidth ? "full" : "", this.reveal ? "reveal" : ""].filter(Boolean).join(" ");
    return l`
      <section class=${r} part="section" ?data-revealed=${this.revealed}>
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
d.styles = [
  b,
  p`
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
x([
  i({ type: String, reflect: !0 })
], d.prototype, "tone", 2);
x([
  i({ type: Boolean })
], d.prototype, "reveal", 2);
x([
  i({ type: Boolean, attribute: "full-width" })
], d.prototype, "fullWidth", 2);
x([
  _()
], d.prototype, "revealed", 2);
x([
  _()
], d.prototype, "hasHead", 2);
d = x([
  v("sd-section")
], d);
var se = Object.defineProperty, ae = Object.getOwnPropertyDescriptor, I = (r, e, a, s) => {
  for (var t = s > 1 ? void 0 : s ? ae(e, a) : e, o = r.length - 1, n; o >= 0; o--)
    (n = r[o]) && (t = (s ? n(e, a, t) : n(t)) || t);
  return s && t && se(e, a, t), t;
};
let $ = class extends h {
  constructor() {
    super(...arguments), this.speed = 30, this.paused = !1, this.recopy = () => {
      var e, a;
      for (const s of this.querySelectorAll(":scope > [data-sd-clone]")) s.remove();
      const r = (e = this.shadowRoot) == null ? void 0 : e.querySelector("slot:not([name])");
      for (const s of (r == null ? void 0 : r.assignedNodes()) ?? []) {
        let t;
        if (s.nodeType === Node.ELEMENT_NODE) t = s.cloneNode(!0);
        else if (s.nodeType === Node.TEXT_NODE && ((a = s.textContent) != null && a.trim()))
          t = document.createElement("span"), t.textContent = s.textContent;
        else continue;
        t.removeAttribute("id"), t.querySelectorAll("[id]").forEach((o) => o.removeAttribute("id")), t.setAttribute("slot", "copy"), t.setAttribute("aria-hidden", "true"), t.setAttribute("inert", ""), t.setAttribute("data-sd-clone", ""), this.appendChild(t);
      }
    };
  }
  connectedCallback() {
    super.connectedCallback(), G() && (this.paused = !0);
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
$.styles = [
  b,
  p`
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
I([
  i({ type: Number })
], $.prototype, "speed", 2);
I([
  i({ type: Boolean, reflect: !0 })
], $.prototype, "paused", 2);
$ = I([
  v("sd-marquee")
], $);
var oe = Object.defineProperty, ne = Object.getOwnPropertyDescriptor, E = (r, e, a, s) => {
  for (var t = s > 1 ? void 0 : s ? ne(e, a) : e, o = r.length - 1, n; o >= 0; o--)
    (n = r[o]) && (t = (s ? n(e, a, t) : n(t)) || t);
  return s && t && oe(e, a, t), t;
};
let y = class extends h {
  constructor() {
    super(...arguments), this.position = 50, this.beforeLabel = "Before", this.afterLabel = "After";
  }
  onInput(r) {
    this.position = this.clamp(Number(r.target.value));
  }
  clamp(r) {
    return Number.isFinite(r) ? Math.min(100, Math.max(0, r)) : 50;
  }
  render() {
    const r = this.clamp(this.position);
    return l`
      <div class="box" part="container">
        <div class="layer"><slot name="before"></slot></div>
        <div class="layer" style="clip-path: inset(0 ${100 - r}% 0 0)"><slot name="after"></slot></div>
        <div class="divider" style="left: ${r}%"></div>
        <span class="label before" aria-hidden="true">${this.beforeLabel}</span>
        <span class="label after" aria-hidden="true">${this.afterLabel}</span>
        <input type="range" min="0" max="100" .value=${String(r)} @input=${this.onInput}
          aria-label="${this.beforeLabel} / ${this.afterLabel}"
          aria-valuetext="${r}% ${this.beforeLabel}" />
      </div>
    `;
  }
};
y.styles = [
  b,
  p`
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
E([
  i({ type: Number })
], y.prototype, "position", 2);
E([
  i({ type: String, attribute: "before-label" })
], y.prototype, "beforeLabel", 2);
E([
  i({ type: String, attribute: "after-label" })
], y.prototype, "afterLabel", 2);
y = E([
  v("sd-before-after")
], y);
export {
  be as APP_CONFIG,
  ue as ARTICLES,
  pe as CASE_STUDIES,
  ve as CHANGELOG,
  de as COURSES,
  me as GqlController,
  P as GqlError,
  fe as PRICING_PLANS,
  y as SdBeforeAfter,
  c as SdButton,
  f as SdConsentBanner,
  A as SdFooter,
  $ as SdMarquee,
  u as SdNav,
  d as SdSection,
  he as TESTIMONIALS,
  le as clearGqlCache,
  ce as gql,
  ge as hasConsent,
  z as readConfig,
  B as readConsent,
  ye as resetConsent,
  b as sdBaseStyles,
  W as writeConsent
};
