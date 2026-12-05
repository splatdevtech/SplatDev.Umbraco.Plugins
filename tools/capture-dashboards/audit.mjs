/**
 * Audits every plugin's Umbraco 17 backoffice UI against a running baseline, without
 * writing anything into the repository.
 *
 * capture.mjs only covers the plugins listed in dashboards.json and saves screenshots
 * into each plugin's docs/. This script reads its targets from every umbraco-package.json
 * instead, so a plugin cannot be skipped by being left off a list, and it writes its
 * report and screenshots to AUDIT_OUT (default: $TMPDIR/plugin-audit).
 *
 * For each plugin it checks:
 *   1. manifest   - the plugin is listed by /manifest/manifest/private with extensions.
 *                   Serving umbraco-package.json over HTTP is not enough; Umbraco has to
 *                   register it, or nothing appears and nothing errors.
 *   2. modules    - every element/js/api module named in the manifest imports cleanly,
 *                   and a property editor or workspace view defines its custom element.
 *                   A Lit `css` block that interpolates a plain string throws here.
 *   3. pages      - each dashboard, section and section view opens, paints real text, and
 *                   makes no failed same-origin request and logs no console error. An empty
 *                   state painted after a failed call counts as a failure, not a pass.
 *
 * Usage (site already running):
 *   BASE_URL=http://127.0.0.1:5000 UMB_USER=admin@splatdev.com UMB_PASS=... \
 *     node audit.mjs [PluginName ...]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE_URL || "http://127.0.0.1:5000";
const USER = process.env.UMB_USER || "admin@splatdev.com";
const PASS = process.env.UMB_PASS;
const ROOT = process.env.REPO_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.AUDIT_OUT || path.join(process.env.TMPDIR || os.tmpdir(), "plugin-audit");
const WAIT = Number(process.env.AUDIT_WAIT_MS || 6000);
const ONLY = process.argv.slice(2);
if (!PASS) { console.error("UMB_PASS not set"); process.exit(2); }
fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });

// ---- targets, from every umbraco-package.json -------------------------------------------
const BUILTIN_SECTIONS = {
  "Umb.Section.Content": "content", "Umb.Section.Media": "media",
  "Umb.Section.Settings": "settings", "Umb.Section.Members": "member-management",
  "Umb.Section.Users": "user-management", "Umb.Section.Packages": "packages",
  "Umb.Section.Translation": "translation",
};
const loose = (s) => { try { return JSON.parse(s); } catch {
  return JSON.parse(s.replace(/^﻿/, "").replace(/\/\/[^\n]*/g, "").replace(/,(\s*[}\]])/g, "$1")); } };

const plugins = [];
const sectionPath = { ...BUILTIN_SECTIONS };
for (const top of fs.readdirSync(ROOT).filter((d) => d.startsWith("SplatDev.Umbraco.Plugins."))) {
  const dirs = [top, ...fs.readdirSync(path.join(ROOT, top), { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith("SplatDev.Umbraco.Plugins.")).map((e) => path.join(top, e.name))];
  for (const dir of dirs) {
    if (/Tests$/.test(dir) || !fs.existsSync(path.join(ROOT, dir, path.basename(dir) + ".csproj"))) continue;
    const ap = path.join(ROOT, dir, "App_Plugins");
    const manifests = fs.existsSync(ap) ? fs.readdirSync(ap)
      .map((f) => path.join(ap, f, "umbraco-package.json")).filter((f) => fs.existsSync(f)) : [];
    const exts = [], names = [];
    for (const m of manifests) {
      const pkg = loose(fs.readFileSync(m, "utf8"));
      names.push(pkg.name);
      for (const e of pkg.extensions || []) {
        exts.push(e);
        if (e.type === "section" && e.meta?.pathname) sectionPath[e.alias] = e.meta.pathname;
      }
    }
    plugins.push({ plugin: path.basename(dir).replace("SplatDev.Umbraco.Plugins.", ""), dir, names, exts });
  }
}
const sectionOf = (e) => {
  const c = (e.conditions || []).find((x) => x.alias === "Umb.Condition.SectionAlias");
  const m = Array.isArray(c?.match) ? c.match[0] : c?.match;
  return m ? sectionPath[m] : undefined;
};
const targets = plugins.filter((p) => !ONLY.length || ONLY.includes(p.plugin));

// ---- browser ------------------------------------------------------------------------------
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
const page = await ctx.newPage();
await page.goto(`${BASE}/umbraco`, { waitUntil: "networkidle", timeout: 180_000 });
const userBox = page.locator('input[name="username"], input[type="email"]').first();
await userBox.waitFor({ state: "visible", timeout: 90_000 });
await userBox.fill(USER);
await page.locator('input[name="password"], input[type="password"]').first().fill(PASS);
await page.locator('button[type="submit"], uui-button[type="submit"]').first().click();
await page.waitForURL(/\/umbraco\/section\//, { timeout: 120_000 });
await page.waitForTimeout(3000);
console.log("login: ok");

const api = (url, init = {}) => page.evaluate(async ([url, init]) => {
  const r = await fetch(url, { credentials: "include", ...init,
    headers: { Authorization: "Bearer [redacted]", "Content-Type": "application/json", ...(init.headers || {}) } });
  const text = await r.text();
  let body = null; try { body = JSON.parse(text); } catch { body = text.slice(0, 300); }
  return { status: r.status, body };
}, [url, init]);

// A custom section is available once registered but visible only once a user group is
// granted it, so an ungranted section would audit as blank. Grant every plugin section to
// the admin group first.
const customSections = Object.keys(sectionPath).filter((a) => !BUILTIN_SECTIONS[a]);
{
  const groups = await api(`${BASE}/umbraco/management/api/v1/user-group?skip=0&take=100`);
  const admin = groups.body?.items?.find((g) => g.alias === "admin");
  if (admin) {
    const full = (await api(`${BASE}/umbraco/management/api/v1/user-group/${admin.id}`)).body;
    const missing = customSections.filter((s) => !full.sections.includes(s));
    if (missing.length) {
      full.sections = [...full.sections, ...missing];
      const r = await api(`${BASE}/umbraco/management/api/v1/user-group/${admin.id}`,
        { method: "PUT", body: JSON.stringify(full) });
      console.log(`granted ${missing.join(", ")} to admin: ${r.status}`);
      await page.goto(`${BASE}/umbraco`, { waitUntil: "networkidle" }); await page.waitForTimeout(3000);
    }
  } else console.log("admin group not found; custom sections may audit blank");
}

// 1. manifest registration
const reg = await api(`${BASE}/umbraco/management/api/v1/manifest/manifest/private`);
const registered = new Map((Array.isArray(reg.body) ? reg.body : []).map((m) => [m.name, (m.extensions || []).length]));
console.log(`manifest endpoint: ${reg.status}, ${registered.size} packages`);

const GLOBAL_NOISE = [/is already registered/i];
const PANEL_ERROR = /failed to load[^|]{0,80}|could not (?:load|be loaded)[^|]{0,80}|something went wrong[^|]{0,60}|unexpected error[^|]{0,60}/i;
const results = [];
for (const p of targets) {
  const r = { plugin: p.plugin, problems: [], pages: [], notes: [] };
  results.push(r);
  if (!p.exts.length) { r.notes.push("no Umbraco 17 UI (no umbraco-package.json extensions)"); report(r); continue; }
  for (const n of p.names) {
    const count = registered.get(n);
    if (count === undefined) r.problems.push(`manifest "${n}" is not registered with Umbraco`);
    else if (!count) r.problems.push(`manifest "${n}" registered with 0 extensions`);
  }

  // 2. modules
  for (const e of p.exts) {
    for (const key of ["element", "js", "api"]) {
      const mod = e[key];
      if (typeof mod !== "string" || !mod.startsWith("/")) continue;
      const res = await page.evaluate(async ([mod, elementName, needsElement]) => {
        try {
          const m = await import(mod);
          if (!needsElement) return { ok: true };
          if (elementName) return customElements.get(elementName) ? { ok: true, tag: elementName }
            : { ok: false, why: `elementName ${elementName} not defined after import` };
          const cls = m.default ?? m.element;
          if (typeof cls !== "function") return { ok: false, why: "module has no default/element export" };
          const tag = customElements.getName?.(cls);
          return tag ? { ok: true, tag } : { ok: false, why: "exported class is not a defined custom element" };
        } catch (err) { return { ok: false, why: `import threw: ${String(err).slice(0, 200)}` }; }
      }, [mod, e.elementName, key === "element"]);
      if (!res.ok) r.problems.push(`${e.type} ${e.alias}: ${key} ${mod} — ${res.why}`);
    }
  }

  // 3. pages
  for (const e of p.exts) {
    let url;
    if (e.type === "dashboard") { const s = sectionOf(e);
      url = s && e.meta?.pathname ? `/umbraco/section/${s}/dashboard/${e.meta.pathname}` : null;
      if (!url) { r.problems.push(`dashboard ${e.alias}: cannot build URL (section ${JSON.stringify(e.conditions)}, pathname ${e.meta?.pathname})`); continue; } }
    else if (e.type === "section") url = e.meta?.pathname ? `/umbraco/section/${e.meta.pathname}` : null;
    else if (e.type === "sectionView") { const s = sectionOf(e); url = s && e.meta?.pathname ? `/umbraco/section/${s}/view/${e.meta.pathname}` : null; }
    else continue;
    if (!url) { r.problems.push(`${e.type} ${e.alias}: cannot build URL`); continue; }
    r.pages.push(await visit(p.plugin, e, url, r));
  }
  report(r);
}

async function visit(plugin, e, url, r) {
  const errors = [], bad = [];
  const onErr = (m) => m.type() === "error" && errors.push(m.text().slice(0, 200));
  const onPageErr = (err) => errors.push(`pageerror: ${String(err).slice(0, 200)}`);
  const onResp = (res) => {
    const u = res.url();
    // AUDIT_TRACE=<regex> logs matching responses, for proving a request succeeded rather
    // than only that nothing failed.
    if (process.env.AUDIT_TRACE && new RegExp(process.env.AUDIT_TRACE).test(u))
      console.log(`       trace: ${res.status()} ${res.request().method()} ${u.replace(BASE, "")} ${res.headers()["content-type"] || ""}`);
    if (!u.startsWith(BASE) || res.status() < 400) return;
    if (/\.(png|jpe?g|gif|svg|ico|woff2?|ttf|map)(\?|$)/i.test(u)) return;
    bad.push(`${res.status()} ${res.request().method()} ${u.replace(BASE, "")}`);
  };
  page.on("console", onErr); page.on("pageerror", onPageErr); page.on("response", onResp);
  let chars = 0, text = "", fail = null;
  try {
    // Not "networkidle" alone: a view holding a live event stream (PdfCurator's review queue)
    // is never idle, so the goto timed out exactly when the stream worked. Load, then give
    // the network a bounded chance to settle; a failed stream still shows up in onResp.
    await page.goto(`${BASE}${url}`, { waitUntil: "load", timeout: 90_000 });
    await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(WAIT);
    ({ chars, text } = await page.evaluate(() => {
      const seen = new Set(); let chars = 0; const parts = [];
      const visit = (root) => { for (const el of root.querySelectorAll("*")) {
        if (el.shadowRoot) visit(el.shadowRoot);
        if (el.children.length) continue;
        const b = el.getBoundingClientRect();
        if (b.top < 70 || b.width < 1 || b.height < 1) continue;
        const t = (el.textContent || "").trim();
        if (!t || seen.has(t)) continue; seen.add(t); chars += t.length; parts.push(t);
      } };
      visit(document);
      return { chars, text: parts.join(" | ").slice(0, 400) };
    }));
  } catch (err) { fail = String(err).split("\n")[0].slice(0, 160); }
  page.off("console", onErr); page.off("pageerror", onPageErr); page.off("response", onResp);
  const shot = path.join(OUT, "shots", `${plugin}--${e.alias.replace(/[^\w.-]/g, "_")}.png`);
  await page.screenshot({ path: shot }).catch(() => {});
  const mine = errors.filter((x) => !GLOBAL_NOISE.some((re) => re.test(x)));
  const why = fail ? `navigation: ${fail}`
    : bad.length ? `request failed: ${bad.slice(0, 3).join("; ")}`
    : mine.length ? `console error: ${mine[0]}`
    : chars < 40 ? `only ${chars} visible characters`
    // A panel can paint plenty of text and still be an error: PdfCurator's views drew a
    // full card saying its components failed to load, with no console error and no failed
    // request, and passed every other check here.
    : PANEL_ERROR.test(text) ? `panel shows an error: ${text.match(PANEL_ERROR)[0]}` : null;
  if (why) r.problems.push(`${e.type} ${url}: ${why}`);
  return { type: e.type, url, chars, text, bad, errors: mine, shot };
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
