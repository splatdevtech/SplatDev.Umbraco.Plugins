import { i as b } from "./chunks/lit-element-D6O-zI68.js";
const v = b`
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
class d extends Error {
  constructor(r, t = {}) {
    super(r), this.name = "GqlError", this.code = t.code, this.status = t.status;
  }
}
function g(s = document.documentElement) {
  return {
    endpoint: s.getAttribute("data-sd-graphql") || "/graphql",
    culture: s.getAttribute("data-sd-culture") || s.getAttribute("lang") || ""
  };
}
const a = /* @__PURE__ */ new Map();
function S() {
  a.clear();
}
function I(s, r, t = {}) {
  const e = t.config ?? g(), i = { ...r };
  i.culture === void 0 && e.culture && (i.culture = e.culture);
  const n = `${e.endpoint}|${e.culture}|${s}|${JSON.stringify(i)}`, f = a.get(n);
  if (f) return f;
  const y = t.fetchImpl ?? fetch;
  let l = a.get(n);
  if (!l) {
    const u = (async () => {
      var p, h;
      const o = await y(e.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: s, variables: i })
      });
      if (!o.ok) throw new d(`GraphQL request failed (${o.status})`, { status: o.status });
      let c;
      try {
        c = await o.json();
      } catch {
        throw new d("GraphQL response was not valid JSON", { status: o.status });
      }
      if ((p = c.errors) != null && p.length) {
        const m = c.errors[0];
        throw new d(m.message ?? "GraphQL error", { code: (h = m.extensions) == null ? void 0 : h.code, status: o.status });
      }
      return c.data;
    })();
    l = u, a.set(n, u), u.catch(() => {
      a.get(n) === u && a.delete(n);
    });
  }
  return $(l, t.signal);
}
function $(s, r) {
  return r ? r.aborted ? Promise.reject(new DOMException("Aborted", "AbortError")) : new Promise((t, e) => {
    const i = () => e(new DOMException("Aborted", "AbortError"));
    r.addEventListener("abort", i, { once: !0 }), s.then(t, e).finally(() => r.removeEventListener("abort", i));
  }) : s;
}
const w = `query Courses($category: String, $first: Int, $skip: Int, $culture: String) {
  courses(category: $category, first: $first, skip: $skip, culture: $culture) {
    key name url category summary imageUrl startDate durationHours format classSize seatsLeft enrolUrl
  }
}`, A = `query CaseStudies($industry: String, $first: Int, $skip: Int, $culture: String) {
  caseStudies(industry: $industry, first: $first, skip: $skip, culture: $culture) {
    key name url industry summary imageUrl
  }
}`, q = `query Articles($first: Int, $skip: Int, $culture: String) {
  articles(first: $first, skip: $skip, culture: $culture) {
    key name url summary imageUrl publishDate
  }
}`, x = `query PricingPlans($culture: String) {
  pricingPlans(culture: $culture) {
    key name description monthlyPrice yearlyPrice currency features isPopular ctaText ctaUrl sortOrder
  }
}`, C = `query Testimonials($kind: String, $first: Int, $skip: Int, $culture: String) {
  testimonials(kind: $kind, first: $first, skip: $skip, culture: $culture) {
    key quote authorName authorRole kind photoUrl
  }
}`, E = `query Changelog($first: Int, $skip: Int, $culture: String) {
  changelog(first: $first, skip: $skip, culture: $culture) {
    key version title body releaseDate
  }
}`, P = `query AppConfig($culture: String) {
  appConfig(culture: $culture) {
    iosStoreUrl androidStoreUrl minimumIosVersion minimumAndroidVersion featureFlags
  }
}`;
class U {
  constructor(r, t) {
    this.host = r, this.run = t, this.status = "idle", r.addController(this);
  }
  hostConnected() {
    this.refresh();
  }
  hostDisconnected() {
    var r;
    (r = this.abort) == null || r.abort();
  }
  async refresh() {
    var t;
    (t = this.abort) == null || t.abort();
    const r = new AbortController();
    this.abort = r, this.status = "loading", this.host.requestUpdate();
    try {
      const e = await this.run(g(), r.signal);
      if (r.signal.aborted) return;
      this.value = e, this.error = void 0, this.status = "done";
    } catch (e) {
      if (r.signal.aborted) return;
      this.error = e, this.status = "error", console.warn("[splatdev-themes] GraphQL request failed; keeping server-rendered content.", e);
    }
    this.host.requestUpdate();
  }
}
export {
  P as APP_CONFIG,
  q as ARTICLES,
  A as CASE_STUDIES,
  E as CHANGELOG,
  w as COURSES,
  U as GqlController,
  d as GqlError,
  x as PRICING_PLANS,
  C as TESTIMONIALS,
  S as clearGqlCache,
  I as gql,
  g as readConfig,
  v as sdBaseStyles
};
