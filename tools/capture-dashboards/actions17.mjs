/**
 * Exercises plugin actions on a running Umbraco17.Baseline - the part audit.mjs does not
 * cover, since it only loads each page.
 *
 * Each check reports one of:
 *   pass        - the action ran and did what it should
 *   reached     - the request got to the action, which declined for a reason outside the
 *                 plugin (no mail provider configured, ...). Routing and auth are proven.
 *   FAIL        - anything else: 401/404/405, a redirect to the login page, an HTML body
 *                 where JSON was expected, or a result that is wrong.
 *
 * Usage: tools/capture-dashboards/run-baseline.sh 17 actions17.mjs [check ...]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE_URL || "http://127.0.0.1:5000";
const USER = process.env.UMB_USER || "admin@splatdev.com";
const PASS = process.env.UMB_PASS;
const ONLY = process.argv.slice(2);
if (!PASS) { console.error("UMB_PASS not set"); process.exit(2); }

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();

// The baseline serves App_Plugins from resources embedded when it was built. With
// ACTIONS_LOCAL_DIST=1 the repo's current dist files are served instead, so a client fix
// can be checked against the real server without rebuilding the site.
if (process.env.ACTIONS_LOCAL_DIST) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const local = new Map();
  for (const d of fs.readdirSync(ROOT).filter((d) => d.startsWith("SplatDev.Umbraco.Plugins."))) {
    const ap = path.join(ROOT, d, "App_Plugins");
    if (fs.existsSync(ap)) for (const n of fs.readdirSync(ap)) local.set(n, path.join(ap, n));
  }
  await page.route(/\/App_Plugins\/[^/]+\/dist\//, (route) => {
    const [, name, rest] = new URL(route.request().url()).pathname.match(/^\/App_Plugins\/([^/]+)\/(dist\/.*)$/);
    const file = local.has(name) && path.join(local.get(name), rest);
    if (!file || !fs.existsSync(file)) return route.continue();
    route.fulfill({ path: file, contentType: "text/javascript" });
  });
  console.log("serving App_Plugins/*/dist from the repo");
}
await page.goto(`${BASE}/umbraco`, { waitUntil: "load", timeout: 180_000 });
const userBox = page.locator('input[name="username"], input[type="email"]').first();
await userBox.waitFor({ state: "visible", timeout: 90_000 });
await userBox.fill(USER);
await page.locator('input[name="password"], input[type="password"]').first().fill(PASS);
await page.locator('button[type="submit"], uui-button[type="submit"]').first().click();
await page.waitForURL(/\/umbraco\/section\//, { timeout: 120_000 });
await page.waitForTimeout(3000);
console.log("login: ok");

/** The same request a Lit dashboard's auth-fetch sends. Never follows a redirect. */
const api = (url, init = {}) => page.evaluate(async ([url, init]) => {
  const r = await fetch(url, { credentials: "include", redirect: "manual", ...init,
    headers: { Authorization: "Bearer [redacted]", "Content-Type": "application/json", ...(init.headers || {}) } });
  if (r.type === "opaqueredirect") return { status: "redirect", json: false, body: null };
  const type = (r.headers.get("content-type") || "").split(";")[0];
  const text = await r.text();
  let body = text.slice(0, 300); try { body = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, type, json: typeof body === "object", body };
}, [`${BASE}${url}`, init]);

const routeFailure = (r) =>
  r.status === "redirect" ? "redirected to login (arrived anonymous)"
  : [401, 403].includes(r.status) ? `${r.status} - not authorised`
  : [404, 405].includes(r.status) ? `${r.status} - no such route/method`
  : null;

const results = [];
const report = (name, verdict, detail) => {
  results.push({ name, verdict, detail });
  console.log(`${verdict.padEnd(8)} ${name}${detail ? ` - ${detail}` : ""}`);
};

/**
 * Mounts a plugin's Lit element inside the running backoffice, so it resolves the auth
 * context exactly as it does on its dashboard, and runs `body` against it as `el`.
 */
const withElement = (tag, url, body) => page.evaluate(async ([tag, url, body]) => {
  await import(url);
  document.getElementById("audit-host")?.remove();
  const host = document.createElement("div");
  host.id = "audit-host";
  (document.querySelector("umb-app") || document.body).appendChild(host);
  const el = document.createElement(tag);
  host.appendChild(el);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, ms = 15000) => { for (let t = 0; t < ms; t += 200) { if (f()) return true; await sleep(200); } return false; };
  const button = (label) => [...el.shadowRoot.querySelectorAll("uui-button")].find((b) => (b.label || b.textContent).trim().startsWith(label));
  const api = (u, init = {}) => fetch(u, { ...init, headers: { Authorization: "Bearer [redacted]", "Content-Type": "application/json", ...(init.headers || {}) } });
  try { return await new Function("el", "sleep", "until", "button", "api", `return (async () => { ${body} })()`)(el, sleep, until, button, api); }
  finally { host.remove(); }
}, [tag, url, body]);

const checks = {
  /** The success message used to be cleared in the same tick it was set. */
  async ToastNotifications() {
    const out = await withElement("toastnotifications-dashboard", "/App_Plugins/ToastNotifications/dist/dashboard.js", `
      const probe = "audit-probe-" + Date.now();
      await until(() => el.shadowRoot && button("Create"));
      el._draft = { ...el._draft, title: probe, body: "audit" };
      await el.updateComplete;
      button("Create").click();
      await until(() => el._toasts.some((t) => t.title === probe));
      await sleep(300);
      const msg = el._msg;
      for (const t of el._toasts.filter((t) => t.title.startsWith("audit-probe-")))
        await api("/umbraco/api/toastnotifications/Delete?id=" + t.id, { method: "DELETE" });
      return { listed: el._toasts.some((t) => t.title === probe), msg };`);
    if (!out.listed) return report("ToastNotifications create", "FAIL", "created toast not listed");
    if (!out.msg?.ok) return report("ToastNotifications create", "FAIL", `no success message (${JSON.stringify(out.msg)})`);
    report("ToastNotifications create", "pass", `created, listed, "${out.msg.text}" shown`);
  },

  /** A site with no dictionary items used to get no translation fields at all. */
  async DictionaryManager() {
    const out = await withElement("dictionarymanager-dashboard", "/App_Plugins/DictionaryManager/dist/dictionarymanager-dashboard.element.js", `
      const probe = "audit-probe-" + Date.now();
      await until(() => !el._loading && el.shadowRoot && button("Add item"));
      const langs = [...el._languages];
      el._newKey = probe;
      await el.updateComplete;
      button("Add item").click();
      await until(() => el._items.some((i) => i.key === probe));
      const listed = el._items.some((i) => i.key === probe);
      for (const i of el._items.filter((i) => i.key.startsWith("audit-probe-")))
        await api("/umbraco/api/dictionarymanager/Delete?key=" + encodeURIComponent(i.key), { method: "DELETE" });
      return { langs, listed, message: el._message, items: el._items.length };`);
    if (!out.langs.length) return report("DictionaryManager languages", "FAIL", `no language columns (${out.items} items on the site)`);
    report("DictionaryManager languages", "pass", out.langs.join(", "));
    report("DictionaryManager create", out.listed ? "pass" : "FAIL", out.listed ? "created, listed, deleted" : JSON.stringify(out.message));
  },

  /** Route changed in v2.15.0 and was never exercised. */
  async Mailer() {
    const r = await api("/umbraco/api/mailer/send-test?email=audit-probe%40example.com", { method: "POST" });
    const bad = routeFailure(r);
    if (bad) return report("Mailer send-test", "FAIL", bad);
    if (r.status >= 200 && r.status < 300) return report("Mailer send-test", "pass", `${r.status}`);
    // The baseline has no Microsoft Graph configuration, so the action itself declining is
    // the expected outcome: it proves the route and the auth, which is what changed.
    report("Mailer send-test", "reached", `${r.status}: ${JSON.stringify(r.body).slice(0, 160)}`);
  },
};

for (const [name, fn] of Object.entries(checks)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  try { await fn(); } catch (e) { report(name, "FAIL", `threw: ${String(e).split("\n")[0].slice(0, 160)}`); }
}
await browser.close();
const failed = results.filter((r) => r.verdict === "FAIL");
console.log(`\n${results.length} checks, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
