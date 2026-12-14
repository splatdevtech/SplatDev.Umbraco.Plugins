import { LitElement as f, css as p, html as i, nothing as c } from "/App_Plugins/ThemesBase/dist/lit.js";
import { state as g, property as m } from "/App_Plugins/ThemesBase/dist/lit.js";
import { sdBaseStyles as v, gql as N, CASE_STUDIES as B, GqlController as I, ARTICLES as R, readConfig as U } from "/App_Plugins/ThemesBase/dist/core.js";
import { repeat as E } from "/App_Plugins/ThemesBase/dist/lit.js";
import { ifDefined as w } from "/App_Plugins/ThemesBase/dist/lit.js";
function u(s, r) {
  customElements.get(s) || customElements.define(s, r);
}
function b(s) {
  const r = (s ?? "").trim();
  if (r)
    return /^(javascript|data|vbscript):/i.test(r.replace(/[\u0000- ]/g, "")) ? void 0 : r;
}
function A(s, r) {
  return Number.isInteger(s) && s > 0 ? s : r;
}
var F = Object.defineProperty, G = (s, r, t, a) => {
  for (var e = void 0, o = s.length - 1, d; o >= 0; o--)
    (d = s[o]) && (e = d(r, t, e) || e);
  return e && F(r, t, e), e;
};
const D = class D extends f {
  constructor() {
    super(...arguments), this.filled = /* @__PURE__ */ new Set(), this.onSlot = (r) => {
      const t = r.target, a = t.name, e = new Set(this.filled);
      t.assignedNodes({ flatten: !0 }).length ? e.add(a) : e.delete(a), this.filled = e;
    };
  }
  connectedCallback() {
    super.connectedCallback(), this.filled = new Set([...this.children].map((r) => r.getAttribute("slot") ?? "").filter(Boolean));
  }
  render() {
    const r = (a) => this.filled.has(a), t = i`<div class="badge" part="badge" ?hidden=${!r("badge")}><slot name="badge" @slotchange=${this.onSlot}></slot></div>`;
    return i`
      <section class="hero" part="hero">
        <div class="inner ${r("media") ? "with-media" : ""}">
          <div class="copy">
            <div class="eyebrow" ?hidden=${!r("eyebrow")}><slot name="eyebrow" @slotchange=${this.onSlot}></slot></div>
            <div class="title"><slot name="title" @slotchange=${this.onSlot}></slot></div>
            <div class="lead" ?hidden=${!r("lead")}><slot name="lead" @slotchange=${this.onSlot}></slot></div>
            <div class="actions" ?hidden=${!r("actions")}><slot name="actions" @slotchange=${this.onSlot}></slot></div>
            ${r("media") ? null : t}
          </div>
          <div class="media" part="media" ?hidden=${!r("media")}>
            <slot name="media" @slotchange=${this.onSlot}></slot>
            ${r("media") ? t : null}
          </div>
        </div>
      </section>
    `;
  }
};
D.styles = [
  v,
  p`
      :host { display: block; }
      .hero {
        position: relative; overflow: hidden;
        background:
          radial-gradient(60rem 30rem at 85% -10%, color-mix(in srgb, var(--sd-color-primary, #8056D1) 55%, transparent), transparent 70%),
          radial-gradient(40rem 24rem at -10% 110%, color-mix(in srgb, var(--sd-color-accent, #9d7be0) 30%, transparent), transparent 70%),
          var(--sd-color-ink, #0a0a0a);
        color: var(--sd-color-surface, #ffffff);
        padding: clamp(4rem, 10vw, 8rem) var(--sd-space-5, 1.5rem);
      }
      .inner { max-width: 1200px; margin: 0 auto; display: grid; gap: var(--sd-space-7, 3rem); align-items: center; }
      @media (min-width: 900px) { .inner.with-media { grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr); } }
      [hidden] { display: none !important; }
      .eyebrow {
        display: inline-block; margin-bottom: var(--sd-space-4, 1rem);
        padding: var(--sd-space-1, 0.25rem) var(--sd-space-3, 0.75rem);
        border: 1px solid color-mix(in srgb, var(--sd-color-accent, #9d7be0) 60%, transparent);
        border-radius: 999px; color: var(--sd-color-accent, #9d7be0);
        font-size: 0.8125rem; letter-spacing: 0.12em; text-transform: uppercase;
      }
      ::slotted([slot="title"]) {
        margin: 0; color: inherit;
        font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: clamp(2.5rem, 6vw, 4.75rem); line-height: 1.02; letter-spacing: -0.02em; font-weight: 700;
      }
      .lead { margin-top: var(--sd-space-5, 1.5rem); max-width: 38rem; font-size: 1.1875rem; opacity: 0.82; }
      ::slotted([slot="lead"]) { margin: 0; color: inherit; }
      .actions { margin-top: var(--sd-space-6, 2rem); display: flex; flex-wrap: wrap; gap: var(--sd-space-3, 0.75rem); }
      .media { position: relative; }
      ::slotted([slot="media"]) {
        display: block; width: 100%; height: auto;
        border-radius: var(--sd-radius, 20px);
        box-shadow: 0 30px 80px color-mix(in srgb, var(--sd-color-primary, #8056D1) 35%, transparent);
      }
      .badge {
        display: inline-flex; align-items: center; gap: var(--sd-space-2, 0.5rem);
        margin-top: var(--sd-space-4, 1rem);
        padding: var(--sd-space-3, 0.75rem) var(--sd-space-4, 1rem);
        background: var(--sd-color-surface, #ffffff); color: var(--sd-color-ink, #0a0a0a);
        border-radius: calc(var(--sd-radius, 20px) * 0.75);
        box-shadow: 0 16px 40px color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 35%, transparent);
        font-weight: 600;
      }
      @media (min-width: 900px) {
        .with-media .badge { position: absolute; left: calc(-1 * var(--sd-space-6, 2rem)); bottom: var(--sd-space-6, 2rem); margin: 0; }
      }
    `
];
let y = D;
G([
  g()
], y.prototype, "filled");
u("corp-hero", y);
var Y = Object.defineProperty, J = (s, r, t, a) => {
  for (var e = void 0, o = s.length - 1, d; o >= 0; o--)
    (d = s[o]) && (e = d(r, t, e) || e);
  return e && Y(r, t, e), e;
};
const L = class L extends f {
  render() {
    const r = b(this.href), t = i`<slot name="title"></slot>`;
    return i`
      <div class="card" part="card">
        <div class="index" part="index"><slot name="index"></slot></div>
        <div class="title">${r ? i`<a href=${r}>${t}</a>` : t}</div>
        <div class="body"><slot></slot></div>
        <div class="link"><slot name="link"></slot></div>
      </div>
    `;
  }
};
L.styles = [
  v,
  p`
      :host { display: block; height: 100%; }
      .card {
        position: relative; height: 100%;
        display: flex; flex-direction: column; gap: var(--sd-space-3, 0.75rem);
        padding: var(--sd-space-6, 2rem);
        background: var(--sd-color-surface, #ffffff);
        color: var(--sd-color-ink, #0a0a0a);
        border: 1px solid color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 10%, transparent);
        border-radius: var(--sd-radius, 20px);
        transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
      }
      .card:hover {
        border-color: var(--sd-color-primary, #8056D1);
        box-shadow: 0 16px 40px color-mix(in srgb, var(--sd-color-primary, #8056D1) 16%, transparent);
      }
      .index {
        font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: 2.5rem; font-weight: 700; line-height: 1;
        color: var(--sd-color-primary, #8056D1);
      }
      ::slotted([slot="title"]) {
        margin: 0; font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: 1.375rem; line-height: 1.25; color: inherit;
      }
      .title a { color: inherit; text-decoration: none; }
      .title a::after { content: ""; position: absolute; inset: 0; border-radius: inherit; }
      .title a:focus-visible { outline: none; }
      .card:focus-within { outline: 2px solid var(--sd-color-accent, #9d7be0); outline-offset: 3px; }
      .body { color: var(--sd-color-muted, #555555); flex: 1; }
      ::slotted(:not([slot])) { margin: 0; }
      .link { position: relative; z-index: 1; }
      ::slotted([slot="link"]) { color: var(--sd-color-primary, #8056D1); font-weight: 600; }
    `
];
let x = L;
J([
  m({ type: String })
], x.prototype, "href");
u("corp-card", x);
const z = class z extends f {
  render() {
    return i`<div class="stats" part="stats"><slot></slot></div>`;
  }
};
z.styles = [
  v,
  p`
      :host { display: block; }
      .stats {
        display: grid; gap: var(--sd-space-5, 1.5rem);
        grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
      }
      ::slotted([data-stat]) {
        padding: var(--sd-space-5, 1.5rem) var(--sd-space-5, 1.5rem) var(--sd-space-5, 1.5rem) var(--sd-space-5, 1.5rem);
        border-left: 3px solid var(--sd-color-primary, #8056D1);
        background: color-mix(in srgb, var(--sd-color-primary, #8056D1) 6%, var(--sd-color-surface, #ffffff));
        border-radius: 0 var(--sd-radius, 20px) var(--sd-radius, 20px) 0;
      }
    `
];
let $ = z;
u("corp-stats", $);
const _ = class _ extends f {
  render() {
    return i`
      <figure part="quote">
        <blockquote><slot></slot></blockquote>
        <figcaption>
          <slot name="photo"></slot>
          <div>
            <div class="name"><slot name="name"></slot></div>
            <div class="role"><slot name="role"></slot></div>
          </div>
        </figcaption>
      </figure>
    `;
  }
};
_.styles = [
  v,
  p`
      :host { display: block; }
      figure {
        margin: 0; padding: clamp(2rem, 5vw, 4rem);
        background: var(--sd-color-ink, #0a0a0a); color: var(--sd-color-surface, #ffffff);
        border-radius: var(--sd-radius, 20px);
        position: relative; overflow: hidden;
      }
      figure::before {
        content: ""; position: absolute; inset: auto -6rem -6rem auto; width: 18rem; height: 18rem; border-radius: 50%;
        background: radial-gradient(circle, color-mix(in srgb, var(--sd-color-primary, #8056D1) 55%, transparent), transparent 70%);
        pointer-events: none;
      }
      blockquote {
        position: relative; margin: 0;
        font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: clamp(1.375rem, 2.6vw, 2rem); line-height: 1.3; font-weight: 500;
      }
      blockquote::before {
        content: "\\201C"; display: block; height: 0.6em; margin-bottom: var(--sd-space-3, 0.75rem);
        font-size: 4rem; line-height: 1; color: var(--sd-color-accent, #9d7be0);
      }
      ::slotted(:not([slot])) { margin: 0; color: inherit; }
      figcaption {
        position: relative; margin-top: var(--sd-space-6, 2rem);
        display: flex; align-items: center; gap: var(--sd-space-4, 1rem);
      }
      ::slotted([slot="photo"]) {
        width: 3.5rem; height: 3.5rem; border-radius: 50%; object-fit: cover; display: block;
      }
      .name { font-weight: 700; }
      .role { opacity: 0.7; font-size: 0.9375rem; }
    `
];
let k = _;
u("corp-quote", k);
const q = class q extends f {
  render() {
    return i`
      <div class="cta" part="cta">
        <slot name="title"></slot>
        <div class="body"><slot></slot></div>
        <div class="actions"><slot name="actions"></slot></div>
      </div>
    `;
  }
};
q.styles = [
  v,
  p`
      :host { display: block; padding: var(--sd-space-8, 4rem) var(--sd-space-5, 1.5rem); }
      .cta {
        max-width: 1200px; margin: 0 auto;
        padding: clamp(2.5rem, 6vw, 5rem);
        background:
          radial-gradient(40rem 20rem at 100% 0%, color-mix(in srgb, var(--sd-color-accent, #9d7be0) 70%, transparent), transparent 70%),
          var(--sd-color-primary, #8056D1);
        color: #ffffff;
        border-radius: var(--sd-radius, 20px);
        text-align: center;
      }
      ::slotted([slot="title"]) {
        margin: 0 auto; max-width: 36rem; color: inherit;
        font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: clamp(2rem, 4vw, 3rem); line-height: 1.1;
      }
      .body { margin: var(--sd-space-4, 1rem) auto 0; max-width: 34rem; opacity: 0.9; font-size: 1.125rem; }
      ::slotted(:not([slot])) { margin: 0; color: inherit; }
      .actions {
        margin-top: var(--sd-space-6, 2rem);
        display: flex; flex-wrap: wrap; justify-content: center; gap: var(--sd-space-3, 0.75rem);
      }
    `
];
let S = q;
u("corp-cta", S);
const O = p`
  /* Always in the tree, so a screen reader is already watching it when error-label arrives. */
  .status { color: var(--sd-color-muted, #555555); font-size: 0.9375rem; }
  .status:not(:empty) { margin-bottom: var(--sd-space-4, 1rem); }
  [hidden] { display: none !important; }
  .grid {
    display: grid; gap: var(--sd-space-5, 1.5rem);
    grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
  }
  .rows { display: grid; gap: 0; }
  .grid[aria-busy="true"], .rows[aria-busy="true"] { opacity: 0.6; transition: opacity 0.2s ease; }
  a[data-case], ::slotted(a[data-case]) {
    display: flex; flex-direction: column; gap: var(--sd-space-2, 0.5rem);
    padding: var(--sd-space-4, 1rem);
    background: var(--sd-color-surface, #ffffff);
    color: var(--sd-color-ink, #0a0a0a);
    border: 1px solid color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 10%, transparent);
    border-radius: var(--sd-radius, 20px);
    text-decoration: none;
    transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  }
  a[data-case]:hover, ::slotted(a[data-case]:hover) {
    border-color: var(--sd-color-primary, #8056D1);
    transform: translateY(-2px);
    box-shadow: 0 12px 32px color-mix(in srgb, var(--sd-color-primary, #8056D1) 18%, transparent);
  }
  a[data-article], ::slotted(a[data-article]) {
    display: grid; gap: var(--sd-space-1, 0.25rem);
    padding: var(--sd-space-4, 1rem) 0;
    color: var(--sd-color-ink, #0a0a0a);
    border-bottom: 1px solid color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 12%, transparent);
    text-decoration: none;
  }
  a[data-article]:hover h3, a[data-case]:hover h3 { color: var(--sd-color-primary, #8056D1); }
  a:focus-visible, ::slotted(a:focus-visible) {
    outline: 2px solid var(--sd-color-accent, #9d7be0); outline-offset: 3px;
  }
  img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: calc(var(--sd-radius, 20px) * 0.6); }
  h3 { margin: 0; font-size: 1.25rem; line-height: 1.25; transition: color 0.2s ease; }
  p { margin: 0; color: var(--sd-color-muted, #555555); }
  .tag, time {
    font-size: 0.8125rem; letter-spacing: 0.08em; text-transform: uppercase;
    color: var(--sd-color-primary, #8056D1);
  }
`;
var K = Object.defineProperty, n = (s, r, t, a) => {
  for (var e = void 0, o = s.length - 1, d; o >= 0; o--)
    (d = s[o]) && (e = d(r, t, e) || e);
  return e && K(r, t, e), e;
};
const j = class j extends f {
  constructor() {
    super(...arguments), this.industries = "", this.first = 6, this.allLabel = "", this.filterLabel = "", this.errorLabel = "", this.active = "", this.failed = !1, this.loading = !1;
  }
  get industryList() {
    return [...new Set(this.industries.split(",").map((r) => r.trim()).filter(Boolean))];
  }
  disconnectedCallback() {
    var r;
    super.disconnectedCallback(), (r = this.abort) == null || r.abort(), this.abort = void 0, this.loading = !1;
  }
  async choose(r) {
    var a;
    if ((a = this.abort) == null || a.abort(), this.abort = void 0, this.active = r, this.failed = !1, !r) {
      this.results = void 0, this.loading = !1;
      return;
    }
    const t = new AbortController();
    this.abort = t, this.loading = !0;
    try {
      const e = await N(
        B,
        { industry: r || null, first: A(this.first, 6) },
        { signal: t.signal }
      );
      if (t.signal.aborted) return;
      this.results = (e == null ? void 0 : e.caseStudies) ?? [];
    } catch (e) {
      if (t.signal.aborted) return;
      this.results = void 0, this.active = "", this.failed = !0, console.warn("[splatdev-themes] Case studies request failed; keeping server-rendered content.", e);
    }
    this.loading = !1, this.abort = void 0;
  }
  card(r) {
    const t = b(r.imageUrl);
    return i`<a data-case href=${w(b(r.url))}>
      ${t ? i`<img src=${t} alt="" loading="lazy" decoding="async">` : c}
      ${r.industry ? i`<span class="tag" data-industry>${r.industry}</span>` : c}
      <h3>${r.name}</h3>
      ${r.summary ? i`<p>${r.summary}</p>` : c}
    </a>`;
  }
  render() {
    const r = this.industryList, t = this.results !== void 0, a = (e, o) => i`<button type="button"
      aria-pressed=${this.active === e ? "true" : "false"}
      @click=${() => void this.choose(e)}>${o}</button>`;
    return i`
      <sd-section part="section">
        <slot name="title" slot="title"></slot>
        ${r.length ? i`<div class="filters" role="group" aria-label=${w(this.filterLabel || void 0)}>
              ${a("", this.allLabel)}${r.map((e) => a(e, e))}
            </div>` : c}
        <div class="status" role="status">${this.failed ? this.errorLabel : c}</div>
        <div class="grid server" part="items" ?hidden=${t} aria-busy=${this.loading ? "true" : "false"}><slot name="items"></slot></div>
        <div class="grid results" part="results" ?hidden=${!t} aria-busy=${this.loading ? "true" : "false"}>
          ${E(this.results ?? [], (e) => e.key, (e) => this.card(e))}
        </div>
      </sd-section>
    `;
  }
};
j.styles = [
  v,
  O,
  p`
      :host { display: block; }
      .filters { display: flex; flex-wrap: wrap; gap: var(--sd-space-2, 0.5rem); margin-bottom: var(--sd-space-5, 1.5rem); }
      .filters button {
        font: inherit; font-size: 0.9375rem; cursor: pointer;
        padding: var(--sd-space-2, 0.5rem) var(--sd-space-4, 1rem);
        border-radius: 999px;
        border: 1px solid color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 18%, transparent);
        background: var(--sd-color-surface, #ffffff); color: var(--sd-color-ink, #0a0a0a);
        transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
      }
      .filters button:hover { border-color: var(--sd-color-primary, #8056D1); }
      .filters button[aria-pressed="true"] {
        background: var(--sd-color-primary, #8056D1); border-color: var(--sd-color-primary, #8056D1); color: #ffffff;
      }
      .filters button:focus-visible { outline: 2px solid var(--sd-color-accent, #9d7be0); outline-offset: 2px; }
    `
];
let l = j;
n([
  m({ type: String })
], l.prototype, "industries");
n([
  m({ type: Number })
], l.prototype, "first");
n([
  m({ type: String, attribute: "all-label" })
], l.prototype, "allLabel");
n([
  m({ type: String, attribute: "filter-label" })
], l.prototype, "filterLabel");
n([
  m({ type: String, attribute: "error-label" })
], l.prototype, "errorLabel");
n([
  g()
], l.prototype, "active");
n([
  g()
], l.prototype, "results");
n([
  g()
], l.prototype, "failed");
n([
  g()
], l.prototype, "loading");
u("corp-work", l);
var M = Object.defineProperty, T = (s, r, t, a) => {
  for (var e = void 0, o = s.length - 1, d; o >= 0; o--)
    (d = s[o]) && (e = d(r, t, e) || e);
  return e && M(r, t, e), e;
};
const P = class P extends f {
  constructor() {
    super(...arguments), this.first = 3, this.errorLabel = "", this.data = new I(this, async (r, t) => {
      const a = await N(R, { first: A(this.first, 3) }, { config: r, signal: t });
      return (a == null ? void 0 : a.articles) ?? [];
    });
  }
  date(r) {
    if (!r) return "";
    const t = new Date(r);
    if (Number.isNaN(t.getTime())) return "";
    try {
      return new Intl.DateTimeFormat(U().culture || void 0, { dateStyle: "medium" }).format(t);
    } catch {
      return t.toISOString().slice(0, 10);
    }
  }
  row(r) {
    return i`<a data-article href=${w(b(r.url))}>
      ${r.publishDate ? i`<time datetime=${r.publishDate}>${this.date(r.publishDate)}</time>` : c}
      <h3>${r.name}</h3>
      ${r.summary ? i`<p>${r.summary}</p>` : c}
    </a>`;
  }
  render() {
    const { status: r, value: t } = this.data, a = r === "done" && !!(t != null && t.length);
    return i`
      <sd-section part="section">
        <slot name="title" slot="title"></slot>
        <div class="status" role="status">${r === "error" ? this.errorLabel : c}</div>
        <div class="rows server" part="items" ?hidden=${a}><slot name="items"></slot></div>
        <div class="rows results" part="results" ?hidden=${!a}>
          ${E(a ? t : [], (e) => e.key, (e) => this.row(e))}
        </div>
      </sd-section>
    `;
  }
};
P.styles = [
  v,
  O,
  p`
      :host { display: block; }
      a[data-article] { grid-template-columns: 1fr; }
      @media (min-width: 768px) {
        a[data-article] { grid-template-columns: 10rem minmax(0, 1fr); column-gap: var(--sd-space-5, 1.5rem); }
        a[data-article] time { grid-row: span 2; padding-top: 0.3rem; }
      }
    `
];
let h = P;
T([
  m({ type: Number })
], h.prototype, "first");
T([
  m({ type: String, attribute: "error-label" })
], h.prototype, "errorLabel");
u("corp-insights", h);
export {
  x as CorpCard,
  S as CorpCta,
  y as CorpHero,
  h as CorpInsights,
  k as CorpQuote,
  $ as CorpStats,
  l as CorpWork
};
