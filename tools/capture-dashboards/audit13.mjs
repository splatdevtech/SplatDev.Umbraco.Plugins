/**
 * Audits every plugin's Umbraco 13 (AngularJS) backoffice UI against a running
 * Umbraco13.Baseline, without writing anything into the repository.
 *
 * Umbraco 13 discovers a plugin only through a physical App_Plugins/<Name>/package.manifest.
 * A NuGet install puts it there through the package's buildTransitive copy target; a project
 * reference does not, so copy the folders in before starting the site (see the README).
 *
 * For each plugin it checks:
 *   1. files     - every javascript, css and view the manifest names is served.
 *   2. controllers - every ng-controller a view names is registered with the umbraco module.
 *                    A view whose controller never registered renders its raw template.
 *   3. dashboards - each dashboard appears as a tab on its section, and opening it paints
 *                   real text with no failed same-origin request and no console error.
 *
 * Usage (site already running):
 *   BASE_URL=http://127.0.0.1:5001 UMB_USER=admin@splatdev.com UMB_PASS=... node audit13.mjs [Plugin ...]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE_URL || "http://127.0.0.1:5001";
const USER = process.env.UMB_USER || "admin@splatdev.com";
const PASS = process.env.UMB_PASS;
const ROOT = process.env.REPO_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.AUDIT_OUT || path.join(process.env.TMPDIR || os.tmpdir(), "plugin-audit13");
const WAIT = Number(process.env.AUDIT_WAIT_MS || 5000);
const ONLY = process.argv.slice(2);
if (!PASS) { console.error("UMB_PASS not set"); process.exit(2); }
fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });

const loose = (s) => { s = s.replace(/^﻿/, ""); try { return JSON.parse(s); } catch {
  return JSON.parse(s.replace(/(^|[^:"])\/\/[^\n]*/g, "$1").replace(/,(\s*[}\]])/g, "$1")); } };
const appPath = (p) => (p || "").replace(/^~/, "");

// ---- targets ----------------------------------------------------------------------------
const plugins = [];
for (const top of fs.readdirSync(ROOT).filter((d) => d.startsWith("SplatDev.Umbraco.Plugins."))) {
  const dirs = [top, ...fs.readdirSync(path.join(ROOT, top), { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith("SplatDev.Umbraco.Plugins.")).map((e) => path.join(top, e.name))];
  for (const dir of dirs) {
    if (/Tests$/.test(dir) || !fs.existsSync(path.join(ROOT, dir, path.basename(dir) + ".csproj"))) continue;
    const ap = path.join(ROOT, dir, "App_Plugins");
    const manifests = fs.existsSync(ap) ? fs.readdirSync(ap)
      .map((f) => path.join(ap, f, "package.manifest")).filter((f) => fs.existsSync(f)) : [];
    const m = { js: [], css: [], dashboards: [], editors: [] };
    for (const f of manifests) {
      const pkg = loose(fs.readFileSync(f, "utf8"));
      m.js.push(...(pkg.javascript || []).map(appPath));
      m.css.push(...(pkg.css || []).map(appPath));
      for (const d of pkg.dashboards || []) m.dashboards.push({ alias: d.alias, view: appPath(d.view), sections: d.sections || [] });
      for (const e of pkg.propertyEditors || []) m.editors.push({ alias: e.alias, view: appPath(e.editor?.view) });
    }
    plugins.push({ plugin: path.basename(dir).replace("SplatDev.Umbraco.Plugins.", ""), manifests: manifests.length, ...m });
  }
}
const targets = plugins.filter((p) => !ONLY.length || ONLY.includes(p.plugin));

// ---- login --------------------------------------------------------------------------------
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
const bootErrors = [];
page.on("pageerror", (e) => bootErrors.push(String(e).slice(0, 200)));
await page.goto(`${BASE}/umbraco`, { waitUntil: "networkidle", timeout: 180_000 });
await page.locator('input[name="username"], #umb-username').first().fill(USER, { timeout: 90_000 });
const pw = page.locator('input[name="password"], input[type="password"]').first();
await pw.fill(PASS);
// 13.x's login button is a uui-button inside a web component; submitting the form from the
// password field is the reliable way to press it.
await pw.press("Enter");
await page.waitForFunction(() => !!document.querySelector("#mainwrapper, .umb-app-header, umb-app-header"), null, { timeout: 120_000 });
await page.waitForTimeout(4000);
console.log(`login: ok${bootErrors.length ? `; ${bootErrors.length} page errors during boot` : ""}`);
for (const e of bootErrors) console.log(`   boot: ${e}`);

// Read per plugin, not once: with a cold Smidge cache the plugin bundle is still loading
// straight after login, and every controller would look unregistered.
const registeredControllers = async () => new Set(await page.evaluate(() => {
  const names = [];
  for (const mod of ["umbraco", "umbraco.controllers"]) {
    try { for (const q of angular.module(mod)._invokeQueue)
      if (q[0] === "$controllerProvider" && q[1] === "register") names.push(q[2][0]); } catch { /* module absent */ }
  }
  return names;
}));
const status = (url) => page.evaluate(async (u) => (await fetch(u, { credentials: "include" })).status, url);
const text = (url) => page.evaluate(async (u) => { const r = await fetch(u, { credentials: "include" }); return r.ok ? r.text() : ""; }, url);

// The backoffice asks this for each section's dashboards; the answer is what a user sees.
const dashCache = new Map();
const dashboardsFor = async (section) => {
  if (!dashCache.has(section)) dashCache.set(section, await page.evaluate(async (s) => {
    const r = await fetch(`/umbraco/backoffice/UmbracoApi/Dashboard/GetDashboard?section=${s}`, {
      credentials: "include", headers: { "X-UMB-XSRF-TOKEN": decodeURIComponent((document.cookie.match(/UMB-XSRF-TOKEN=([^;]+)/) || [])[1] || "") } });
    const raw = (await r.text()).replace(/^\)\]\}',?\n?/, "");
    try { return JSON.parse(raw); } catch { return { error: r.status }; }
  }, section));
  return dashCache.get(section);
};

// The backoffice registers plugin controllers as their scripts arrive, which can be after
// the page looks ready. Whichever plugin was audited first used to be reported as "not
// registered" (2fa, alphabetically), so wait until the set stops growing.
for (let last = -1, i = 0; i < 30; i++) {
  const n = (await registeredControllers()).size;
  if (n === last) break;
  last = n; await page.waitForTimeout(1000);
}

const results = [];
for (const p of targets) {
  const r = { plugin: p.plugin, problems: [], notes: [], pages: [] };
  results.push(r);
  if (!p.manifests) { r.notes.push("no Umbraco 13 UI (no package.manifest)"); report(r); continue; }

  for (const f of [...p.js, ...p.css, ...p.dashboards.map((d) => d.view), ...p.editors.map((e) => e.view)].filter(Boolean)) {
    const s = await status(f);
    if (s !== 200) r.problems.push(`${f} answered ${s}`);
  }
  const registered = await registeredControllers();
  for (const v of [...p.dashboards.map((d) => d.view), ...p.editors.map((e) => e.view)].filter(Boolean)) {
    const html = await text(v);
    for (const [, name] of html.matchAll(/ng-controller="\s*([\w.$]+)/g))
      if (!registered.has(name)) r.problems.push(`${v}: controller ${name} is not registered`);
  }

  for (const d of p.dashboards) {
    for (const section of d.sections) {
      const tabs = await dashboardsFor(section);
      const list = Array.isArray(tabs) ? tabs : [];
      const idx = list.findIndex((t) => t.alias === d.alias);
      if (idx < 0) { r.problems.push(`dashboard ${d.alias} is not offered on section ${section}${tabs?.error ? ` (dashboard API ${tabs.error})` : ""}`); continue; }
      r.pages.push(await visit(p.plugin, d, section, idx, r));
    }
  }
  report(r);
}

async function visit(plugin, d, section, idx, r) {
  const errors = [], bad = [];
  const onErr = (m) => m.type() === "error" && errors.push(m.text().slice(0, 200));
  const onPageErr = (e) => errors.push(`pageerror: ${String(e).slice(0, 200)}`);
  const onResp = (res) => {
    const u = res.url();
    if (!u.startsWith(BASE) || res.status() < 400 || /\.(png|jpe?g|gif|svg|ico|woff2?|ttf|map)(\?|$)/i.test(u)) return;
    bad.push(`${res.status()} ${res.request().method()} ${u.replace(BASE, "")}`);
  };
  let chars = 0, painted = "", fail = null;
  try {
    // Tabs overflow into a "more" menu once a section has enough dashboards, so clicking the
    // nth tab is not reliable. Mount the view the way the dashboard tab does - ng-include it
    // under the running backoffice's injector - so its controller runs with the real services.
    await page.goto(`${BASE}/umbraco#/${section}`, { waitUntil: "networkidle", timeout: 60_000 });
    await page.waitForTimeout(1500);
    page.on("console", onErr); page.on("pageerror", onPageErr); page.on("response", onResp);
    await page.evaluate((view) => {
      document.getElementById("audit-host")?.remove();
      const host = document.createElement("div");
      host.id = "audit-host";
      host.style.cssText = "position:fixed;top:60px;left:0;right:0;bottom:0;background:#fff;z-index:99999;overflow:auto;padding:20px";
      document.body.appendChild(host);
      const inner = document.createElement("div");
      inner.setAttribute("ng-include", `'${view}'`);
      host.appendChild(inner);
      const inj = angular.element(document.body).injector();
      const scope = inj.get("$rootScope").$new();
      inj.get("$compile")(host)(scope);
      scope.$apply();
    }, d.view);
    await page.waitForTimeout(WAIT);
    ({ chars, painted } = await page.evaluate(() => {
      const t = (document.getElementById("audit-host")?.innerText || "").replace(/\s+/g, " ").trim();
      return { chars: t.length, painted: t.slice(0, 400) };
    }));
  } catch (e) { fail = String(e).split("\n")[0].slice(0, 160); }
  page.off("console", onErr); page.off("pageerror", onPageErr); page.off("response", onResp);
  const shot = path.join(OUT, "shots", `${plugin}--${d.alias}.png`);
  await page.screenshot({ path: shot }).catch(() => {});
  const raw = /\{\{[^}]+\}\}/.test(painted);
  const why = fail ? `navigation: ${fail}`
    : bad.length ? `request failed: ${bad.slice(0, 3).join("; ")}`
    : errors.length ? `console error: ${errors[0]}`
    : raw ? "renders raw {{ }} template text - the controller did not run"
    : chars < 40 ? `only ${chars} characters painted` : null;
  if (why) r.problems.push(`dashboard ${d.alias} (${section}): ${why}`);
  return { alias: d.alias, section, chars, painted, bad, errors, shot };
}

function report(r) {
  const tag = r.problems.length ? "FAIL" : r.notes.length ? "NOTE" : "ok  ";
  console.log(`${tag} ${r.plugin}${r.pages.length ? ` (${r.pages.map((x) => x.chars).join("/")} chars)` : ""}`);
  for (const x of [...r.problems, ...r.notes]) console.log(`       ${x}`);
}

await browser.close();
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(results, null, 1));
const failed = results.filter((x) => x.problems.length);
console.log(`\n${results.length} plugins audited, ${failed.length} with problems. Report: ${path.join(OUT, "report.json")}`);
