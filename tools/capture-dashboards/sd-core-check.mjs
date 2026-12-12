/**
 * Browser checks for the SplatDev.Umbraco.Themes.Base kit core on the Umbraco 17 baseline.
 *
 *   SD_CORE_FIXTURE=1 GRAPHQL_SMOKE_FIXTURE=1 tools/capture-dashboards/run-baseline.sh 17 sd-core-check.mjs
 *
 * Runs against the probe page seeded by
 * test-environments/Umbraco17.Baseline/Fixtures/SdCoreFixtureComposer.cs (/sd-core-probe/ en-US,
 * /sd-core-probe-pt/ pt-BR). The raw-HTML half is tools/sd-core-smoke.sh.
 *
 * Each check runs in its own browser context, so storage, media emulation and request routing from
 * one cannot leak into another:
 *   1. every sd-* tag is defined, with no console error, page error, failed request or 4xx/5xx;
 *   2. the consent banner shows; "Essential only" then a reload hides it, and
 *      localStorage['sd-consent'] records analytics:false;
 *   3. with reducedMotion 'reduce' the marquee is paused;
 *   4. on the pt-BR page, gql(COURSES, {first: 1}) returns at least one course;
 *   5. with /graphql answering 500, a GqlController on #probe-courses ends in "error" and the
 *      server-rendered article (slot="items") is still there and visible;
 *   6. under the site's real CSP, a kit's imports work: import() of the two absolute module URLs
 *      (SdPage.CoreModuleUrl / LitModuleUrl) succeeds, and importing core a second time is the
 *      same instance, with no console error and no redefinition error.
 *
 * Kits import those exact URLs; there is no import map (an inline one is blocked by nonce-based
 * CSPs) and no ?v= (a different URL would evaluate a second copy, which re-registers the sd-*
 * elements and throws). No context here uses bypassCSP.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://127.0.0.1:5000";
const EN = `${BASE}/sd-core-probe/`;
const CORE_URL = "/App_Plugins/ThemesBase/dist/core.js";
const LIT_URL = "/App_Plugins/ThemesBase/dist/lit.js";
const PT = `${BASE}/sd-core-probe-pt/`;
const TAGS = [
  "sd-nav", "sd-footer", "sd-consent-banner", "sd-button", "sd-section", "sd-marquee",
  "sd-before-after", "sd-faq", "sd-faq-item", "sd-store-badges",
];

let fails = 0;
const result = (ok, name, detail = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? ` :: ${detail}` : ""}`);
};

// run-baseline.sh waits for /umbraco, which answers before the fixture has seeded the probe page.
for (let i = 0; i < 90; i++) {
  const status = await fetch(EN).then((r) => r.status, () => 0);
  if (status === 200) break;
  await new Promise((r) => setTimeout(r, 2000));
}

const browser = await chromium.launch();
try {
  // 1. Elements defined, and a clean console and network.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const problems = [];
    page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => problems.push(`failed: ${r.url()} ${r.failure()?.errorText ?? ""}`));
    page.on("response", (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

    const res = await page.goto(EN, { waitUntil: "networkidle", timeout: 120_000 });
    result(res?.status() === 200, `en-US probe page is 200`, `HTTP ${res?.status()}`);
    // Bounded: a tag that never registers must fail the check below, not hang the run.
    await page.evaluate((tags) => Promise.race([
      Promise.all(tags.map((t) => customElements.whenDefined(t))),
      new Promise((r) => setTimeout(r, 10_000)),
    ]), TAGS);
    const undefinedTags = await page.evaluate((tags) => tags.filter((t) => !customElements.get(t)), TAGS);
    result(undefinedTags.length === 0, `all ${TAGS.length} sd-* tags defined`, `undefined: ${undefinedTags.join(", ")}`);
    const rendered = await page.evaluate(() =>
      [...document.querySelectorAll("*")].filter((e) => e.localName.startsWith("sd-") && !e.shadowRoot).map((e) => e.localName));
    result(rendered.length === 0, "every sd-* element has a shadow root", rendered.join(", "));
    await page.waitForTimeout(500);
    result(problems.length === 0, "no console errors or failed requests", problems.join(" | "));
    await context.close();
  }

  // 2. Consent banner: shows, "Essential only" + reload hides it, choice is stored.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(EN, { waitUntil: "networkidle", timeout: 120_000 });
    const region = page.getByRole("region", { name: "Cookie consent" });
    result(await region.isVisible(), "consent banner shows on first visit");
    await page.getByRole("button", { name: "Essential only" }).click();
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => customElements.get("sd-consent-banner"));
    // Wait for the element's own render, then inspect it: it must exist (so "hidden" is not
    // just "missing") and its shadow root must render no .banner.
    const after = await page.evaluate(async () => {
      const el = document.querySelector("sd-consent-banner");
      if (!el) return { exists: false };
      await el.updateComplete;
      return { exists: true, upgraded: !!el.shadowRoot, banner: !!el.shadowRoot?.querySelector(".banner") };
    });
    result(after.exists && after.upgraded && after.banner === false,
      "after 'Essential only' and a reload the banner is hidden", JSON.stringify(after));
    const stored = await page.evaluate(() => localStorage.getItem("sd-consent"));
    let parsed = null;
    try { parsed = JSON.parse(stored); } catch { /* reported below */ }
    result(parsed?.v === 1 && parsed?.analytics === false && parsed?.marketing === false,
      "localStorage['sd-consent'] holds analytics:false", String(stored));
    await context.close();
  }

  // 3. Reduced motion pauses the marquee.
  {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto(EN, { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForFunction(() => customElements.get("sd-marquee"));
    const state = await page.evaluate(() => {
      const m = document.querySelector("#probe-marquee");
      const track = m?.shadowRoot?.querySelector(".track");
      return {
        paused: m?.paused === true && m.hasAttribute("paused"),
        trackPaused: !!track?.classList.contains("paused"),
        playState: track ? getComputedStyle(track).animationPlayState : null,
        clones: m?.querySelectorAll(":scope > [data-sd-clone]").length ?? 0,
      };
    });
    result(state.paused && state.trackPaused && state.playState === "paused",
      "with reducedMotion 'reduce' the marquee is paused", JSON.stringify(state));
    await context.close();
  }

  // 4. gql(COURSES) from the pt-BR page.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const res = await page.goto(PT, { waitUntil: "networkidle", timeout: 120_000 });
    result(res?.status() === 200, "pt-BR probe page is 200", `HTTP ${res?.status()}`);
    const out = await page.evaluate(async () => {
      const core = await import("/App_Plugins/ThemesBase/dist/core.js");
      try {
        const data = await core.gql(core.COURSES, { first: 1 });
        return { culture: core.readConfig().culture, courses: data?.courses ?? null };
      } catch (e) {
        return { error: String(e?.message ?? e) };
      }
    });
    result(out.culture === "pt-BR" && Array.isArray(out.courses) && out.courses.length >= 1,
      "gql(COURSES, {first: 1}) returns >= 1 course for pt-BR", JSON.stringify(out).slice(0, 300));
    await context.close();
  }

  // 5. /graphql answering 500 leaves the server-rendered course in place.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(PT, { waitUntil: "networkidle", timeout: 120_000 });
    let routed = 0;
    await page.route("**/graphql", (route) => {
      routed++;
      return route.fulfill({ status: 500, contentType: "application/json", body: '{"errors":[{"message":"forced"}]}' });
    });
    const out = await page.evaluate(async () => {
      const core = await import("/App_Plugins/ThemesBase/dist/core.js");
      core.clearGqlCache();
      const host = document.querySelector("#probe-courses");
      const ctrl = new core.GqlController(host, (cfg, signal) =>
        core.gql(core.COURSES, { first: 1 }, { config: cfg, signal }));
      for (let i = 0; i < 100 && (ctrl.status === "loading" || ctrl.status === "idle"); i++) {
        await new Promise((r) => setTimeout(r, 50));
      }
      await host.updateComplete;
      const article = host.querySelector(':scope > article[slot="items"].probe-course');
      const box = article?.getBoundingClientRect();
      return {
        status: ctrl.status,
        errorStatus: ctrl.error?.status ?? null,
        article: article?.textContent?.trim() ?? null,
        visible: !!box && box.width > 0 && box.height > 0,
      };
    });
    result(routed >= 1 && out.status === "error" && out.errorStatus === 500,
      "GqlController on #probe-courses reaches 'error' on a 500", `routed=${routed} ${JSON.stringify(out)}`);
    result(out.article === "probe-course-server" && out.visible,
      "server-rendered course article stays in place and visible", JSON.stringify(out));
    await context.close();
  }

  // 6. A kit's imports, under the real CSP: absolute URLs, one instance.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const problems = [];
    page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    const res = await page.goto(EN, { waitUntil: "networkidle", timeout: 120_000 });
    const csp = res?.headers()["content-security-policy"] ?? "";
    result(/nonce-/.test(csp), "page is served under a nonce-based CSP", csp || "<no CSP header>");
    const out = await page.evaluate(async ({ coreUrl, litUrl }) => {
      const r = {};
      try {
        const lit = await import(litUrl);
        r.lit = typeof lit.LitElement === "function" && typeof lit.html === "function" && typeof lit.customElement === "function";
      } catch (e) { r.lit = `FAILED: ${e.message}`; }
      try {
        const core = await import(coreUrl);
        r.core = typeof core.gql === "function" && typeof core.SdSection === "function";
        const again = await import(coreUrl);
        r.sameInstance = again === core;
        r.sameElement = customElements.get("sd-section") === core.SdSection;
      } catch (e) { r.core = `FAILED: ${e.message}`; }
      return r;
    }, { coreUrl: CORE_URL, litUrl: LIT_URL });
    await page.waitForTimeout(300);
    result(out.lit === true, `import("${LIT_URL}") works under the CSP`, JSON.stringify(out));
    result(out.core === true, `import("${CORE_URL}") works under the CSP`, JSON.stringify(out));
    result(out.sameInstance === true && out.sameElement === true,
      "a second import of core is the same instance as the layout's", JSON.stringify(out));
    result(problems.length === 0, "no console error or redefinition error from the imports", problems.join(" | "));
    await context.close();
  }
} catch (e) {
  result(false, "sd-core-check ran to completion", e?.stack ?? String(e));
} finally {
  await browser.close();
}

console.log(fails === 0 ? "sd-core-check: all checks passed" : `sd-core-check: ${fails} check(s) failed`);
process.exit(fails === 0 ? 0 : 1);
