import { i as d, n as i, r as E, a as f, b as l, t as v, A as G } from "./chunks/state-CxhrYE5D.js";
const m = d`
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
class L extends Error {
  constructor(e, a = {}) {
    super(e), this.name = "GqlError", this.code = a.code, this.status = a.status;
  }
}
function D(t = document.documentElement) {
  return {
    endpoint: t.getAttribute("data-sd-graphql") || "/graphql",
    culture: t.getAttribute("data-sd-culture") || t.getAttribute("lang") || ""
  };
}
const h = /* @__PURE__ */ new Map();
function ie() {
  h.clear();
}
function le(t, e, a = {}) {
  const s = a.config ?? D(), r = { ...e };
  r.culture === void 0 && s.culture && (r.culture = s.culture);
  const o = `${s.endpoint}|${s.culture}|${t}|${JSON.stringify(r)}`, n = h.get(o);
  if (n) return n;
  const B = a.fetchImpl ?? fetch;
  let P = h.get(o);
  if (!P) {
    const S = (async () => {
      var q, A;
      const b = await B(s.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: t, variables: r })
      });
      if (!b.ok) throw new L(`GraphQL request failed (${b.status})`, { status: b.status });
      let C;
      try {
        C = await b.json();
      } catch {
        throw new L("GraphQL response was not valid JSON", { status: b.status });
      }
      if ((q = C.errors) != null && q.length) {
        const N = C.errors[0];
        throw new L(N.message ?? "GraphQL error", { code: (A = N.extensions) == null ? void 0 : A.code, status: b.status });
      }
      return C.data;
    })();
    P = S, h.set(o, S), S.catch(() => {
      h.get(o) === S && h.delete(o);
    });
  }
  return M(P, a.signal);
}
function M(t, e) {
  return e ? e.aborted ? Promise.reject(new DOMException("Aborted", "AbortError")) : new Promise((a, s) => {
    const r = () => s(new DOMException("Aborted", "AbortError"));
    e.addEventListener("abort", r, { once: !0 }), t.then(a, s).finally(() => e.removeEventListener("abort", r));
  }) : t;
}
const ce = `query Courses($category: String, $first: Int, $skip: Int, $culture: String) {
  courses(category: $category, first: $first, skip: $skip, culture: $culture) {
    key name url category summary imageUrl startDate durationHours format classSize seatsLeft enrolUrl
  }
}`, de = `query CaseStudies($industry: String, $first: Int, $skip: Int, $culture: String) {
  caseStudies(industry: $industry, first: $first, skip: $skip, culture: $culture) {
    key name url industry summary imageUrl
  }
}`, pe = `query Articles($first: Int, $skip: Int, $culture: String) {
  articles(first: $first, skip: $skip, culture: $culture) {
    key name url summary imageUrl publishDate
  }
}`, ue = `query PricingPlans($culture: String) {
  pricingPlans(culture: $culture) {
    key name description monthlyPrice yearlyPrice currency features isPopular ctaText ctaUrl sortOrder
  }
}`, fe = `query Testimonials($kind: String, $first: Int, $skip: Int, $culture: String) {
  testimonials(kind: $kind, first: $first, skip: $skip, culture: $culture) {
    key quote authorName authorRole kind photoUrl
  }
}`, ve = `query Changelog($first: Int, $skip: Int, $culture: String) {
  changelog(first: $first, skip: $skip, culture: $culture) {
    key version title body releaseDate
  }
}`, me = `query AppConfig($culture: String) {
  appConfig(culture: $culture) {
    iosStoreUrl androidStoreUrl minimumIosVersion minimumAndroidVersion featureFlags
  }
}`;
class be {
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
      const s = await this.run(D(), e.signal);
      if (e.signal.aborted) return;
      this.value = s, this.error = void 0, this.status = "done";
    } catch (s) {
      if (e.signal.aborted) return;
      this.error = s, this.status = "error", console.warn("[splatdev-themes] GraphQL request failed; keeping server-rendered content.", s);
    }
    this.host.requestUpdate();
  }
}
const z = "sd-consent", R = "sd-consent-change";
function T() {
  try {
    const t = window.localStorage.getItem(z);
    if (!t) return null;
    const e = JSON.parse(t);
    return !e || typeof e != "object" || e.v !== 1 || typeof e.analytics != "boolean" || typeof e.marketing != "boolean" ? null : { v: 1, analytics: e.analytics, marketing: e.marketing, at: String(e.at ?? "") };
  } catch {
    return null;
  }
}
function he(t) {
  const e = T();
  return e ? e[t] === !0 : !1;
}
function W(t) {
  const e = {
    v: 1,
    analytics: t.analytics,
    marketing: t.marketing,
    at: (/* @__PURE__ */ new Date()).toISOString()
  };
  try {
    window.localStorage.setItem(z, JSON.stringify(e));
  } catch {
  }
  return window.dispatchEvent(
    new CustomEvent(R, { detail: { analytics: e.analytics, marketing: e.marketing } })
  ), e;
}
var J = Object.defineProperty, F = Object.getOwnPropertyDescriptor, $ = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? F(e, a) : e, o = t.length - 1, n; o >= 0; o--)
    (n = t[o]) && (r = (s ? n(e, a, r) : n(r)) || r);
  return s && r && J(e, a, r), r;
};
let p = class extends f {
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
          <div class="links"><slot name="links"></slot></div>
          <div class="cta"><slot name="cta"></slot></div>
        </div>
      </nav>
    `;
  }
};
p.styles = [
  m,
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
$([
  i({ type: Number, attribute: "scroll-threshold" })
], p.prototype, "scrollThreshold", 2);
$([
  i({ type: String, attribute: "menu-label" })
], p.prototype, "menuLabel", 2);
$([
  i({ type: Boolean, reflect: !0 })
], p.prototype, "scrolled", 2);
$([
  E()
], p.prototype, "open", 2);
p = $([
  v("sd-nav")
], p);
var K = Object.getOwnPropertyDescriptor, Q = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? K(e, a) : e, o = t.length - 1, n; o >= 0; o--)
    (n = t[o]) && (r = n(r) || r);
  return r;
};
let j = class extends f {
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
j.styles = [
  m,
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
j = Q([
  v("sd-footer")
], j);
var V = Object.defineProperty, X = Object.getOwnPropertyDescriptor, O = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? X(e, a) : e, o = t.length - 1, n; o >= 0; o--)
    (n = t[o]) && (r = (s ? n(e, a, r) : n(r)) || r);
  return s && r && V(e, a, r), r;
};
let g = class extends f {
  constructor() {
    super(...arguments), this.acceptLabel = "Accept all", this.rejectLabel = "Essential only", this.visible = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this.visible = T() === null;
  }
  choose(t) {
    W({ analytics: t, marketing: t }), this.visible = !1;
  }
  render() {
    return this.visible ? l`
      <div class="banner" role="dialog" aria-live="polite" part="banner">
        <div class="inner">
          <div class="text"><slot></slot></div>
          <div class="actions">
            <button class="reject" type="button" @click=${() => this.choose(!1)}>${this.rejectLabel}</button>
            <button class="accept" type="button" @click=${() => this.choose(!0)}>${this.acceptLabel}</button>
          </div>
        </div>
      </div>
    ` : G;
  }
};
g.styles = [
  m,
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
], g.prototype, "acceptLabel", 2);
O([
  i({ type: String, attribute: "reject-label" })
], g.prototype, "rejectLabel", 2);
O([
  E()
], g.prototype, "visible", 2);
g = O([
  v("sd-consent-banner")
], g);
var Y = Object.defineProperty, H = Object.getOwnPropertyDescriptor, x = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? H(e, a) : e, o = t.length - 1, n; o >= 0; o--)
    (n = t[o]) && (r = (s ? n(e, a, r) : n(r)) || r);
  return s && r && Y(e, a, r), r;
};
let c = class extends f {
  constructor() {
    super(...arguments), this.variant = "primary", this.size = "md", this.disabled = !1, this.fullWidth = !1;
  }
  render() {
    const t = `btn ${this.variant} ${this.size}${this.fullWidth ? " full" : ""}`;
    return this.href && !this.disabled ? l`<a class=${t} href=${this.href} part="button"><slot></slot></a>` : l`<button class=${t} part="button" ?disabled=${this.disabled}><slot></slot></button>`;
  }
};
c.styles = [
  m,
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
], c.prototype, "variant", 2);
x([
  i({ type: String, reflect: !0 })
], c.prototype, "size", 2);
x([
  i({ type: String })
], c.prototype, "href", 2);
x([
  i({ type: Boolean, reflect: !0 })
], c.prototype, "disabled", 2);
x([
  i({ type: Boolean, reflect: !0, attribute: "full-width" })
], c.prototype, "fullWidth", 2);
c = x([
  v("sd-button")
], c);
function U() {
  try {
    return typeof window < "u" && typeof window.matchMedia == "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return !1;
  }
}
function Z(t, e, a = { threshold: 0.15 }) {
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
var ee = Object.defineProperty, re = Object.getOwnPropertyDescriptor, k = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? re(e, a) : e, o = t.length - 1, n; o >= 0; o--)
    (n = t[o]) && (r = (s ? n(e, a, r) : n(r)) || r);
  return s && r && ee(e, a, r), r;
};
let u = class extends f {
  constructor() {
    super(...arguments), this.tone = "default", this.reveal = !1, this.fullWidth = !1, this.revealed = !0;
  }
  connectedCallback() {
    super.connectedCallback(), this.revealed = !this.reveal || U() || typeof IntersectionObserver > "u";
  }
  firstUpdated() {
    this.reveal && !this.revealed && (this.stop = Z(this, () => this.revealed = !0));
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
          <div class="head">
            <div class="eyebrow"><slot name="eyebrow"></slot></div>
            <h2 class="title"><slot name="title"></slot></h2>
            <div class="lead"><slot name="lead"></slot></div>
          </div>
          <slot></slot>
          <div class="actions"><slot name="actions"></slot></div>
        </div>
      </section>
    `;
  }
};
u.styles = [
  m,
  d`
      section { padding: var(--sd-space-8, 4rem) var(--sd-space-5, 1.5rem); }
      section:not(.full) > .inner { max-width: 1200px; margin: 0 auto; }
      .default { background: transparent; }
      .muted { background: color-mix(in srgb, var(--sd-color-muted, #6b7280) 10%, var(--sd-color-surface, #ffffff)); }
      .inverse { background: var(--sd-color-ink, #1a1a1a); color: var(--sd-color-surface, #ffffff); }
      .brand { background: var(--sd-color-primary, #2563eb); color: #ffffff; }
      .inverse ::slotted(*), .brand ::slotted(*) { color: inherit; }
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
k([
  i({ type: String, reflect: !0 })
], u.prototype, "tone", 2);
k([
  i({ type: Boolean })
], u.prototype, "reveal", 2);
k([
  i({ type: Boolean, attribute: "full-width" })
], u.prototype, "fullWidth", 2);
k([
  E()
], u.prototype, "revealed", 2);
u = k([
  v("sd-section")
], u);
var te = Object.defineProperty, se = Object.getOwnPropertyDescriptor, I = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? se(e, a) : e, o = t.length - 1, n; o >= 0; o--)
    (n = t[o]) && (r = (s ? n(e, a, r) : n(r)) || r);
  return s && r && te(e, a, r), r;
};
let w = class extends f {
  constructor() {
    super(...arguments), this.speed = 30, this.paused = !1;
  }
  connectedCallback() {
    super.connectedCallback(), U() && (this.paused = !0);
  }
  // The second group is a clone of the slotted content so the loop is seamless.
  onSlot(t) {
    var s;
    const e = t.target, a = (s = this.shadowRoot) == null ? void 0 : s.querySelector(".copy");
    a && a.replaceChildren(...e.assignedNodes().map((r) => r.cloneNode(!0)));
  }
  render() {
    return l`
      <div class="wrap" part="marquee">
        <div class="track ${this.paused ? "paused" : ""}" style="animation-duration: ${this.speed}s">
          <div class="group"><slot @slotchange=${this.onSlot}></slot></div>
          <div class="group copy" aria-hidden="true"></div>
        </div>
      </div>
    `;
  }
};
w.styles = [
  m,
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
I([
  i({ type: Number })
], w.prototype, "speed", 2);
I([
  i({ type: Boolean, reflect: !0 })
], w.prototype, "paused", 2);
w = I([
  v("sd-marquee")
], w);
var ae = Object.defineProperty, oe = Object.getOwnPropertyDescriptor, _ = (t, e, a, s) => {
  for (var r = s > 1 ? void 0 : s ? oe(e, a) : e, o = t.length - 1, n; o >= 0; o--)
    (n = t[o]) && (r = (s ? n(e, a, r) : n(r)) || r);
  return s && r && ae(e, a, r), r;
};
let y = class extends f {
  constructor() {
    super(...arguments), this.position = 50, this.beforeLabel = "Before", this.afterLabel = "After";
  }
  onInput(t) {
    this.position = Number(t.target.value);
  }
  render() {
    const t = Math.min(100, Math.max(0, this.position));
    return l`
      <div class="box" part="container">
        <div class="layer"><slot name="before"></slot></div>
        <div class="layer" style="clip-path: inset(0 ${100 - t}% 0 0)"><slot name="after"></slot></div>
        <div class="divider" style="left: ${t}%"></div>
        <span class="label before">${this.beforeLabel}</span>
        <span class="label after">${this.afterLabel}</span>
        <input type="range" min="0" max="100" .value=${String(t)} @input=${this.onInput}
          aria-label="${this.beforeLabel} / ${this.afterLabel}" />
      </div>
    `;
  }
};
y.styles = [
  m,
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
_([
  i({ type: Number })
], y.prototype, "position", 2);
_([
  i({ type: String, attribute: "before-label" })
], y.prototype, "beforeLabel", 2);
_([
  i({ type: String, attribute: "after-label" })
], y.prototype, "afterLabel", 2);
y = _([
  v("sd-before-after")
], y);
export {
  me as APP_CONFIG,
  pe as ARTICLES,
  de as CASE_STUDIES,
  ve as CHANGELOG,
  ce as COURSES,
  be as GqlController,
  L as GqlError,
  ue as PRICING_PLANS,
  y as SdBeforeAfter,
  c as SdButton,
  g as SdConsentBanner,
  j as SdFooter,
  w as SdMarquee,
  p as SdNav,
  u as SdSection,
  fe as TESTIMONIALS,
  ie as clearGqlCache,
  le as gql,
  he as hasConsent,
  D as readConfig,
  T as readConsent,
  m as sdBaseStyles
};
