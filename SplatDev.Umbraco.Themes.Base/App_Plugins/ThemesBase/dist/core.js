import { i as y } from "./chunks/lit-element-D6O-zI68.js";
const b = y`
  :host {
    display: block;
    box-sizing: border-box;
    font-family: var(--sd-font-body, system-ui, -apple-system, "Segoe UI", sans-serif);
    font-size: var(--sd-font-size, 1rem);
    line-height: var(--sd-line-height, 1.5);
    color: var(--sd-color-text, #1a1a1a);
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
    font-family: var(--sd-font-heading, var(--sd-font-body, system-ui, sans-serif));
    color: var(--sd-color-heading, var(--sd-color-text, #111111));
    margin: 0 0 var(--sd-space-2, 0.5rem);
  }
  a {
    color: var(--sd-color-link, var(--sd-color-primary, #2563eb));
  }
  img {
    max-width: 100%;
    height: auto;
    border-radius: var(--sd-radius, 0.5rem);
  }
  .sd-card {
    background: var(--sd-color-surface, #ffffff);
    border: 1px solid var(--sd-color-border, #e5e7eb);
    border-radius: var(--sd-radius, 0.5rem);
    padding: var(--sd-space-4, 1rem);
    box-shadow: var(--sd-shadow, 0 1px 2px rgba(0, 0, 0, 0.06));
  }
  .sd-button {
    display: inline-block;
    padding: var(--sd-space-2, 0.5rem) var(--sd-space-4, 1rem);
    background: var(--sd-color-primary, #2563eb);
    color: var(--sd-color-on-primary, #ffffff);
    border: 0;
    border-radius: var(--sd-radius, 0.5rem);
    text-decoration: none;
    cursor: pointer;
  }
  .sd-grid {
    display: grid;
    gap: var(--sd-space-4, 1rem);
    grid-template-columns: repeat(auto-fill, minmax(var(--sd-card-min, 16rem), 1fr));
  }
`;
class p extends Error {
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
const o = /* @__PURE__ */ new Map();
function v() {
  o.clear();
}
function k(s, r, t = {}) {
  const e = t.config ?? g(), a = { ...r };
  a.culture === void 0 && e.culture && (a.culture = e.culture);
  const n = `${e.endpoint}|${e.culture}|${s}|${JSON.stringify(a)}`, l = o.get(n);
  if (l) return l;
  const m = t.fetchImpl ?? fetch, u = (async () => {
    var d, f;
    const i = await m(e.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: s, variables: a }),
      signal: t.signal
    });
    if (!i.ok) throw new p(`GraphQL request failed (${i.status})`, { status: i.status });
    const c = await i.json();
    if ((d = c.errors) != null && d.length) {
      const h = c.errors[0];
      throw new p(h.message ?? "GraphQL error", { code: (f = h.extensions) == null ? void 0 : f.code, status: i.status });
    }
    return c.data;
  })();
  return o.set(n, u), u.catch(() => o.delete(n)), u;
}
const S = `query Courses($category: String, $first: Int, $skip: Int, $culture: String) {
  courses(category: $category, first: $first, skip: $skip, culture: $culture) {
    key name url category summary imageUrl startDate durationHours format classSize seatsLeft enrolUrl
  }
}`, I = `query CaseStudies($industry: String, $first: Int, $skip: Int, $culture: String) {
  caseStudies(industry: $industry, first: $first, skip: $skip, culture: $culture) {
    key name url industry summary imageUrl
  }
}`, q = `query Articles($first: Int, $skip: Int, $culture: String) {
  articles(first: $first, skip: $skip, culture: $culture) {
    key name url summary imageUrl publishDate
  }
}`, C = `query PricingPlans($culture: String) {
  pricingPlans(culture: $culture) {
    key name description monthlyPrice yearlyPrice currency features isPopular ctaText ctaUrl sortOrder
  }
}`, x = `query Testimonials($kind: String, $first: Int, $skip: Int, $culture: String) {
  testimonials(kind: $kind, first: $first, skip: $skip, culture: $culture) {
    key quote authorName authorRole kind photoUrl
  }
}`, A = `query Changelog($first: Int, $skip: Int, $culture: String) {
  changelog(first: $first, skip: $skip, culture: $culture) {
    key version title body releaseDate
  }
}`, w = `query AppConfig($culture: String) {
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
  w as APP_CONFIG,
  q as ARTICLES,
  I as CASE_STUDIES,
  A as CHANGELOG,
  S as COURSES,
  U as GqlController,
  p as GqlError,
  C as PRICING_PLANS,
  x as TESTIMONIALS,
  v as clearGqlCache,
  k as gql,
  g as readConfig,
  b as sdBaseStyles
};
