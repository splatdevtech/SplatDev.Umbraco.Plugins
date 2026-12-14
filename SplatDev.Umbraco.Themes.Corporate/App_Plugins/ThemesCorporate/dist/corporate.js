import { LitElement as f, css as m, html as l, nothing as p } from "/App_Plugins/ThemesBase/dist/lit.js";
import { state as b, property as c } from "/App_Plugins/ThemesBase/dist/lit.js";
import { sdBaseStyles as h, gql as N, CASE_STUDIES as B, GqlController as I, ARTICLES as R, readConfig as U } from "/App_Plugins/ThemesBase/dist/core.js";
import { repeat as A } from "/App_Plugins/ThemesBase/dist/lit.js";
import { ifDefined as w } from "/App_Plugins/ThemesBase/dist/lit.js";
function v(i, e) {
  customElements.get(i) || customElements.define(i, e);
}
function g(i) {
  const e = (i ?? "").trim();
  if (e)
    return /^(javascript|data|vbscript):/i.test(e.replace(/[\u0000- ]/g, "")) ? void 0 : e;
}
function O(i, e) {
  return Number.isInteger(i) && i > 0 ? i : e;
}
var G = Object.defineProperty, M = (i, e, t, s) => {
  for (var r = void 0, a = i.length - 1, o; a >= 0; a--)
    (o = i[a]) && (r = o(e, t, r) || r);
  return r && G(e, t, r), r;
};
const L = class L extends f {
  constructor() {
    super(...arguments), this.filled = /* @__PURE__ */ new Set(), this.onSlot = (e) => {
      const t = e.target, s = t.name, r = new Set(this.filled);
      t.assignedNodes({ flatten: !0 }).length ? r.add(s) : r.delete(s), this.filled = r;
    };
  }
  connectedCallback() {
    super.connectedCallback(), this.filled = new Set([...this.children].map((e) => e.getAttribute("slot") ?? "").filter(Boolean));
  }
  render() {
    const e = (s) => this.filled.has(s), t = l`<div class="badge" part="badge" ?hidden=${!e("badge")}><slot name="badge" @slotchange=${this.onSlot}></slot></div>`;
    return l`
      <section class="hero" part="hero">
        <div class="inner ${e("media") ? "with-media" : ""}">
          <div class="copy">
            <div class="eyebrow" ?hidden=${!e("eyebrow")}><slot name="eyebrow" @slotchange=${this.onSlot}></slot></div>
            <div class="title"><slot name="title" @slotchange=${this.onSlot}></slot></div>
            <div class="lead" ?hidden=${!e("lead")}><slot name="lead" @slotchange=${this.onSlot}></slot></div>
            <div class="actions" ?hidden=${!e("actions")}><slot name="actions" @slotchange=${this.onSlot}></slot></div>
            ${e("media") ? null : t}
          </div>
          <div class="media" part="media" ?hidden=${!e("media")}>
            <slot name="media" @slotchange=${this.onSlot}></slot>
            ${e("media") ? t : null}
          </div>
        </div>
      </section>
    `;
  }
};
L.styles = [
  h,
  m`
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
let y = L;
M([
  b()
], y.prototype, "filled");
v("corp-hero", y);
var Y = Object.defineProperty, J = (i, e, t, s) => {
  for (var r = void 0, a = i.length - 1, o; a >= 0; a--)
    (o = i[a]) && (r = o(e, t, r) || r);
  return r && Y(e, t, r), r;
};
const D = class D extends f {
  render() {
    const e = g(this.href), t = l`<slot name="title"></slot>`;
    return l`
      <div class="card" part="card">
        <div class="index" part="index"><slot name="index"></slot></div>
        <div class="title">${e ? l`<a href=${e}>${t}</a>` : t}</div>
        <div class="body"><slot></slot></div>
        <div class="link"><slot name="link"></slot></div>
      </div>
    `;
  }
};
D.styles = [
  h,
  m`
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
let x = D;
J([
  c({ type: String })
], x.prototype, "href");
v("corp-card", x);
const z = class z extends f {
  render() {
    return l`<div class="stats" part="stats"><slot></slot></div>`;
  }
};
z.styles = [
  h,
  m`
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
v("corp-stats", $);
const _ = class _ extends f {
  render() {
    return l`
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
  h,
  m`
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
v("corp-quote", k);
const q = class q extends f {
  render() {
    return l`
      <div class="cta" part="cta">
        <slot name="title"></slot>
        <div class="body"><slot></slot></div>
        <div class="actions"><slot name="actions"></slot></div>
      </div>
    `;
  }
};
q.styles = [
  h,
  m`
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
v("corp-cta", S);
const T = m`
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
var K = Object.defineProperty, d = (i, e, t, s) => {
  for (var r = void 0, a = i.length - 1, o; a >= 0; a--)
    (o = i[a]) && (r = o(e, t, r) || r);
  return r && K(e, t, r), r;
};
const j = class j extends f {
  constructor() {
    super(...arguments), this.industries = "", this.industryLabels = "", this.first = 6, this.allLabel = "", this.filterLabel = "", this.errorLabel = "", this.emptyLabel = "", this.active = "", this.failed = !1, this.loading = !1;
  }
  /** Value → label, from the parallel `industries` / `industry-labels` lists; first label wins. */
  get labels() {
    const e = this.industries.split(","), t = this.industryLabels.split(","), s = /* @__PURE__ */ new Map();
    return e.forEach((r, a) => {
      const o = r.trim(), E = (t[a] ?? "").trim();
      o && E && !s.has(o) && s.set(o, E);
    }), s;
  }
  labelFor(e) {
    const t = this.labels, s = t.get(e);
    if (s) return s;
    const r = e.toLowerCase();
    for (const [a, o] of t) if (a.toLowerCase() === r) return o;
    return e;
  }
  get industryList() {
    return [...new Set(this.industries.split(",").map((e) => e.trim()).filter(Boolean))];
  }
  disconnectedCallback() {
    var e;
    super.disconnectedCallback(), (e = this.abort) == null || e.abort(), this.abort = void 0, this.loading = !1;
  }
  async choose(e) {
    var s;
    if ((s = this.abort) == null || s.abort(), this.abort = void 0, this.active = e, this.failed = !1, !e) {
      this.results = void 0, this.loading = !1;
      return;
    }
    const t = new AbortController();
    this.abort = t, this.loading = !0;
    try {
      const r = await N(
        B,
        { industry: e || null, first: O(this.first, 6) },
        { signal: t.signal }
      );
      if (t.signal.aborted) return;
      this.results = (r == null ? void 0 : r.caseStudies) ?? [];
    } catch (r) {
      if (t.signal.aborted) return;
      this.results = void 0, this.active = "", this.failed = !0, console.warn("[splatdev-themes] Case studies request failed; keeping server-rendered content.", r);
    }
    this.loading = !1, this.abort = void 0;
  }
  card(e) {
    const t = g(e.imageUrl);
    return l`<a data-case href=${w(g(e.url))}>
      ${t ? l`<img src=${t} alt="" loading="lazy" decoding="async">` : p}
      ${e.industry ? l`<span class="tag" data-industry>${this.labelFor(e.industry)}</span>` : p}
      <h3>${e.name}</h3>
      ${e.summary ? l`<p>${e.summary}</p>` : p}
    </a>`;
  }
  render() {
    var r;
    const e = this.industryList, t = this.results !== void 0, s = (a, o) => l`<button type="button"
      aria-pressed=${this.active === a ? "true" : "false"}
      @click=${() => void this.choose(a)}>${o}</button>`;
    return l`
      <sd-section part="section">
        <slot name="title" slot="title"></slot>
        ${e.length ? l`<div class="filters" role="group" aria-label=${w(this.filterLabel || void 0)}>
              ${s("", this.allLabel)}${e.map((a) => s(a, this.labelFor(a)))}
            </div>` : p}
        <div class="status" role="status">${this.failed ? this.errorLabel : ((r = this.results) == null ? void 0 : r.length) === 0 ? this.emptyLabel : p}</div>
        <div class="grid server" part="items" ?hidden=${t} aria-busy=${this.loading ? "true" : "false"}><slot name="items"></slot></div>
        <div class="grid results" part="results" ?hidden=${!t} aria-busy=${this.loading ? "true" : "false"}>
          ${A(this.results ?? [], (a) => a.key, (a) => this.card(a))}
        </div>
      </sd-section>
    `;
  }
};
j.styles = [
  h,
  T,
  m`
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
let n = j;
d([
  c({ type: String })
], n.prototype, "industries");
d([
  c({ type: String, attribute: "industry-labels" })
], n.prototype, "industryLabels");
d([
  c({ type: Number })
], n.prototype, "first");
d([
  c({ type: String, attribute: "all-label" })
], n.prototype, "allLabel");
d([
  c({ type: String, attribute: "filter-label" })
], n.prototype, "filterLabel");
d([
  c({ type: String, attribute: "error-label" })
], n.prototype, "errorLabel");
d([
  c({ type: String, attribute: "empty-label" })
], n.prototype, "emptyLabel");
d([
  b()
], n.prototype, "active");
d([
  b()
], n.prototype, "results");
d([
  b()
], n.prototype, "failed");
d([
  b()
], n.prototype, "loading");
v("corp-work", n);
var V = Object.defineProperty, F = (i, e, t, s) => {
  for (var r = void 0, a = i.length - 1, o; a >= 0; a--)
    (o = i[a]) && (r = o(e, t, r) || r);
  return r && V(e, t, r), r;
};
const P = class P extends f {
  constructor() {
    super(...arguments), this.first = 3, this.errorLabel = "", this.data = new I(this, async (e, t) => {
      const s = await N(R, { first: O(this.first, 3) }, { config: e, signal: t });
      return (s == null ? void 0 : s.articles) ?? [];
    });
  }
  date(e) {
    if (!e) return "";
    const t = new Date(e);
    if (Number.isNaN(t.getTime())) return "";
    try {
      return new Intl.DateTimeFormat(U().culture || void 0, { dateStyle: "medium" }).format(t);
    } catch {
      return t.toISOString().slice(0, 10);
    }
  }
  row(e) {
    return l`<a data-article href=${w(g(e.url))}>
      ${e.publishDate ? l`<time datetime=${e.publishDate}>${this.date(e.publishDate)}</time>` : p}
      <h3>${e.name}</h3>
      ${e.summary ? l`<p>${e.summary}</p>` : p}
    </a>`;
  }
  render() {
    const { status: e, value: t } = this.data, s = e === "done" && !!(t != null && t.length);
    return l`
      <sd-section part="section">
        <slot name="title" slot="title"></slot>
        <div class="status sr-only" role="status">${e === "error" ? this.errorLabel : p}</div>
        <div class="rows server" part="items" ?hidden=${s}><slot name="items"></slot></div>
        <div class="rows results" part="results" ?hidden=${!s}>
          ${A(s ? t : [], (r) => r.key, (r) => this.row(r))}
        </div>
      </sd-section>
    `;
  }
};
P.styles = [
  h,
  T,
  m`
      :host { display: block; }
      /* The server rows are still correct when a refresh fails, so the error is for screen
         readers only. */
      .sr-only {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0;
      }
      a[data-article] { grid-template-columns: 1fr; }
      @media (min-width: 768px) {
        a[data-article] { grid-template-columns: 10rem minmax(0, 1fr); column-gap: var(--sd-space-5, 1.5rem); }
        a[data-article] time { grid-row: span 2; padding-top: 0.3rem; }
      }
    `
];
let u = P;
F([
  c({ type: Number })
], u.prototype, "first");
F([
  c({ type: String, attribute: "error-label" })
], u.prototype, "errorLabel");
v("corp-insights", u);
export {
  x as CorpCard,
  S as CorpCta,
  y as CorpHero,
  u as CorpInsights,
  k as CorpQuote,
  $ as CorpStats,
  n as CorpWork
};
