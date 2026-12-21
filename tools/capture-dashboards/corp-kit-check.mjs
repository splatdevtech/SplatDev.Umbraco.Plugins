/**
 * Browser checks for SplatDev.Umbraco.Themes.Corporate 2.x on a fresh Umbraco 17 site with the
 * kit's sample content installed (SplatDev:Themes:Corporate:SampleContent=true).
 *
 *   tools/corp-kit-live.sh fresh                       # starts a fresh site and runs this
 *   BASE_URL=http://127.0.0.1:5000 node corp-kit-check.mjs
 *
 * The raw-HTML half is tools/corp-kit-smoke.sh. Each check runs in its own browser context, and
 * no context uses bypassCSP, so everything here runs under the site's real Security CSP:
 *   1. on the en-US home page every corp-* and sd-* tag is defined and has a shadow root, with no
 *      console error, page error, failed request or 4xx/5xx;
 *   2. no request leaves the site's own origin, and the self-hosted Zalando Sans .woff2 files
 *      are served as font/woff2;
 *   3. on the work list, clicking the Health filter shows exactly the Health case study and
 *      that button has aria-pressed="true";
 *   4. with /graphql answering 500, clicking Health keeps the three server-rendered cards
 *      visible and shows corp-work's error label;
 *   5. the es-ES home page shows the Spanish consent banner text.
 *
 * CORP_ES_HOME overrides the es-ES home path (default /es/), CORP_WORK the en-US work list path
 * (default /work/).
 */
import { chromium } from "playwright";

const BASE = (process.env.BASE_URL || "http://127.0.0.1:5000").replace(/\/$/, "");
const HOME = `${BASE}/`;
const WORK = `${BASE}${process.env.CORP_WORK || "/work/"}`;
const ES_HOME = `${BASE}${process.env.CORP_ES_HOME || "/es/"}`;
const ORIGIN = new URL(BASE).origin;
const ERROR_LABEL = "The latest items could not be loaded. Showing the saved ones.";
const ES_CONSENT = "Usamos cookies para que este sitio funcione";

let fails = 0;
const result = (ok, name, detail = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? ` :: ${detail}` : ""}`);
};

/** Every custom element tag (corp-* or sd-*) in the light DOM and in open shadow roots. */
const kitTags = () => {
  const tags = new Set();
  const walk = (root) => {
    for (const el of root.querySelectorAll("*")) {
      if (/^(corp|sd)-/.test(el.localName)) tags.add(el.localName);
      if (el.shadowRoot) walk(el.shadowRoot);
    }
  };
  walk(document);
  return [...tags].sort();
};

const watch = (page) => {
  const problems = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("requestfailed", (r) => problems.push(`failed: ${r.url()} ${r.failure()?.errorText ?? ""}`));
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
  return problems;
};

/** Clicks the filter button whose label is `label` inside corp-work and waits for the request. */
const clickFilter = async (page, label) => {
  const button = page.locator("corp-work").getByRole("button", { name: label, exact: true });
  await button.click();
  await page.waitForFunction(() => {
    const w = document.querySelector("corp-work");
    return w && w.shadowRoot?.querySelector('[aria-busy="true"]') === null;
  }, null, { timeout: 15_000 });
  await page.waitForTimeout(200);
  return button;
};

const browser = await chromium.launch();
try {
  // 1 + 2. Elements defined, clean console and network, nothing off-site, fonts as font/woff2.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const problems = watch(page);
    const requests = [];
    const fonts = [];
    page.on("request", (r) => requests.push(r.url()));
    page.on("response", (r) => {
      if (/\.woff2(\?|$)/.test(r.url())) fonts.push({ url: r.url(), status: r.status(), type: r.headers()["content-type"] ?? "" });
    });

    const res = await page.goto(HOME, { waitUntil: "networkidle", timeout: 120_000 });
    result(res?.status() === 200, "en-US home is 200", `HTTP ${res?.status()}`);
    const csp = res?.headers()["content-security-policy"] ?? "";
    result(/nonce-/.test(csp), "home is served under Security's nonce-based CSP", csp || "<no CSP header>");

    const tags = await page.evaluate(kitTags);
    await page.evaluate((t) => Promise.race([
      Promise.all(t.map((x) => customElements.whenDefined(x))),
      new Promise((r) => setTimeout(r, 10_000)),
    ]), tags);
    const corp = tags.filter((t) => t.startsWith("corp-"));
    result(corp.length >= 4, `home uses corp-* elements (${corp.join(", ")})`, tags.join(", "));
    const undefinedTags = await page.evaluate((t) => t.filter((x) => !customElements.get(x)), tags);
    result(undefinedTags.length === 0, `all ${tags.length} corp-*/sd-* tags on the home page are defined`, `undefined: ${undefinedTags.join(", ")}`);
    const noShadow = await page.evaluate(() =>
      [...document.querySelectorAll("*")].filter((e) => /^(corp|sd)-/.test(e.localName) && !e.shadowRoot).map((e) => e.localName));
    result(noShadow.length === 0, "every corp-*/sd-* element has a shadow root", noShadow.join(", "));

    // Let corp-insights finish its refresh, then judge the console and network.
    await page.waitForTimeout(1500);
    result(problems.length === 0, "no console errors or failed requests on the home page", problems.join(" | "));

    const offsite = [...new Set(requests.filter((u) => !u.startsWith(ORIGIN) && !u.startsWith("data:") && !u.startsWith("blob:")))];
    result(offsite.length === 0, `no request leaves ${ORIGIN} (${requests.length} requests)`, offsite.join(", "));

    // The browser fetches a font only when text needs it; ask for both faces explicitly.
    await page.evaluate(() => document.fonts.ready);
    const fontUrls = await page.evaluate(async () => {
      const urls = [];
      for (const s of document.styleSheets) {
        let rules;
        try { rules = s.cssRules; } catch { continue; }
        for (const r of rules) {
          if (r instanceof CSSFontFaceRule) {
            const m = /url\("?([^")]+)"?\)/.exec(r.style.getPropertyValue("src"));
            if (m) urls.push(new URL(m[1], s.href ?? location.href).href);
          }
        }
      }
      return urls;
    });
    result(fontUrls.length >= 1 && fontUrls.every((u) => u.startsWith(ORIGIN)),
      `the page's @font-face sources are same-origin (${fontUrls.length})`, fontUrls.join(", "));
    const fontChecks = [];
    for (const u of [...new Set(fontUrls)]) {
      const r = await context.request.get(u);
      fontChecks.push({ url: u, status: r.status(), type: r.headers()["content-type"] ?? "" });
    }
    const allFonts = [...fonts, ...fontChecks];
    const badFonts = allFonts.filter((f) => f.status !== 200 || !/^font\/woff2/.test(f.type) || !f.url.startsWith(ORIGIN));
    result(fontChecks.length >= 1 && badFonts.length === 0,
      `self-hosted .woff2 fonts are 200 font/woff2 from ${ORIGIN} (${allFonts.length} fetches)`, JSON.stringify(badFonts.length ? badFonts : allFonts));
    await context.close();
  }

  // 3. Work filter: Health shows exactly the Health case study.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const problems = watch(page);
    const res = await page.goto(WORK, { waitUntil: "networkidle", timeout: 120_000 });
    result(res?.status() === 200, `work list ${WORK} is 200`, `HTTP ${res?.status()}`);
    await page.waitForFunction(() => customElements.get("corp-work"));
    const button = await clickFilter(page, "Health");
    const out = await page.evaluate(() => {
      const w = document.querySelector("corp-work");
      const results = w.shadowRoot.querySelector(".results");
      const cards = [...results.querySelectorAll("a[data-case]")].map((a) => ({
        industry: a.querySelector("[data-industry]")?.textContent?.trim() ?? null,
        name: a.querySelector("h3")?.textContent?.trim() ?? null,
      }));
      return { resultsHidden: results.hidden, cards };
    });
    result(!out.resultsHidden && out.cards.length === 1 && out.cards[0].industry === "Health" && out.cards[0].name === "[Project title B]",
      "clicking Health shows exactly the Health case study", JSON.stringify(out));
    result(await button.getAttribute("aria-pressed") === "true", 'the Health button has aria-pressed="true"');
    const others = await page.locator("corp-work").getByRole("button", { pressed: true }).count();
    result(others === 1, "exactly one filter button is pressed", `pressed=${others}`);
    result(problems.length === 0, "no console errors or failed requests on the work list", problems.join(" | "));
    await context.close();
  }

  // 4. /graphql answering 500: server cards stay, error label shows.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    let routed = 0;
    await page.route("**/graphql**", (route) => {
      routed++;
      return route.fulfill({ status: 500, contentType: "application/json", body: '{"errors":[{"message":"forced"}]}' });
    });
    await page.goto(WORK, { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForFunction(() => customElements.get("corp-work"));
    await clickFilter(page, "Health");
    const out = await page.evaluate(() => {
      const w = document.querySelector("corp-work");
      const server = [...w.querySelectorAll(':scope > a[data-case][slot="items"]')];
      const visible = server.filter((a) => { const b = a.getBoundingClientRect(); return b.width > 0 && b.height > 0; });
      return {
        serverCards: server.length,
        visible: visible.length,
        status: w.shadowRoot.querySelector('[role="status"]')?.textContent?.trim() ?? null,
      };
    });
    result(routed >= 1, "the Health click requested /graphql and was answered 500", `routed=${routed}`);
    result(out.serverCards === 3 && out.visible === 3, "the three server-rendered case-study cards stay visible", JSON.stringify(out));
    result(out.status === ERROR_LABEL, "corp-work shows its error label", JSON.stringify(out));
    await context.close();
  }

  // 5. es-ES home: Spanish consent banner.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const res = await page.goto(ES_HOME, { waitUntil: "networkidle", timeout: 120_000 });
    result(res?.status() === 200, `es-ES home ${ES_HOME} is 200`, `HTTP ${res?.status()}`);
    const region = page.getByRole("region", { name: "Consentimiento de cookies" });
    const visible = await region.isVisible().catch(() => false);
    const text = await page.evaluate(() => document.querySelector("sd-consent-banner")?.textContent?.trim() ?? null);
    result(visible && (text ?? "").includes(ES_CONSENT), "the es-ES home shows the Spanish consent banner", `visible=${visible} text=${text}`);
    const lang = await page.evaluate(() => document.documentElement.lang);
    result(/^es/i.test(lang), "the es-ES home has lang=es*", `lang=${lang}`);
    await context.close();
  }
} catch (e) {
  result(false, "corp-kit-check ran to completion", e?.stack ?? String(e));
} finally {
  await browser.close();
}

console.log(fails === 0 ? "corp-kit-check: all checks passed" : `corp-kit-check: ${fails} check(s) failed`);
process.exit(fails === 0 ? 0 : 1);
