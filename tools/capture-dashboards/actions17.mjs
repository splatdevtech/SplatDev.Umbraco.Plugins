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

let frontEndPage = null;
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

  /**
   * HiddenContent and Restricted act on a page, and the test site has none. This seeds two
   * page types (one with umbracoNaviHide, one without), a published page of each and a
   * member group through the management API, runs the calls the dashboards make, and
   * deletes everything again.
   */
  async ContentActions() {
    const M = "/umbraco/management/api/v1";
    const probe = "auditProbe" + Date.now();
    const id = () => crypto.randomUUID();
    const made = { types: [], docs: [], group: null };
    const must = async (r, what) => { if (r.status >= 300) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`); return r; };
    const docType = (alias, withHide) => ({
      id: id(), alias, name: alias, icon: "icon-document", allowedAsRoot: true, variesByCulture: false,
      variesBySegment: false, isElement: false, allowedDocumentTypes: [], compositions: [], allowedTemplates: [],
      defaultTemplate: null, collection: null, description: null, cleanup: { preventCleanup: false, keepAllVersionsNewerThanDays: null, keepLatestVersionPerDayForDays: null },
      containers: withHide ? [{ id: "c0000000-0000-4000-8000-000000000001", parent: null, name: "Content", type: "Group", sortOrder: 0 }] : [],
      properties: withHide ? [{ id: id(), container: { id: "c0000000-0000-4000-8000-000000000001" }, alias: "umbracoNaviHide", name: "Hide",
        description: null, dataType: { id: "92897bc6-a5f3-4ffe-ae27-f2e7e33dda49" }, variesByCulture: false, variesBySegment: false, sortOrder: 0,
        validation: { mandatory: false, mandatoryMessage: null, regEx: null, regExMessage: null },
        appearance: { labelOnTop: false }, isSensitive: false, visibility: { memberCanView: false, memberCanEdit: false } }] : [],
    });
    try {
      for (const withHide of [true, false]) {
        const t = docType(probe + (withHide ? "Hide" : "Plain"), withHide);
        await must(await api(`${M}/document-type`, { method: "POST", body: JSON.stringify(t) }), "create page type");
        made.types.push(t.id);
        const d = { id: id(), parent: null, documentType: { id: t.id }, template: null, values: [], variants: [{ culture: null, segment: null, name: `${probe} ${withHide ? "with" : "without"} umbracoNaviHide` }] };
        await must(await api(`${M}/document`, { method: "POST", body: JSON.stringify(d) }), "create page");
        made.docs.push(d.id);
        await must(await api(`${M}/document/${d.id}/publish`, { method: "PUT", body: JSON.stringify({ publishSchedules: [{ culture: null }] }) }), "publish page");
        d.withHide = withHide;
        made[withHide ? "hidePage" : "plainPage"] = d;
      }

      // HiddenContent - on a page type that has umbracoNaviHide
      const H = "/umbraco/api/hiddencontent";
      const key = made.hidePage.id;
      let r = await api(`${H}/Hide`, { method: "POST", body: JSON.stringify({ nodes: [key] }) });
      const hideBody = [r.status, r.body];
      const listed = (await api(`${H}/GetHiddenNodes`)).body;
      hideBody.push((await api(`${H}/IsHidden?node=${key}`)).body, hideBody[1]?.affected?.[0]?.isHidden);
      const hiddenOk = r.status === 200 && Array.isArray(listed) && listed.some((n) => String(n.key) === key);
      r = await api(`${H}/Show`, { method: "POST", body: JSON.stringify({ nodes: [key] }) });
      const shownOk = r.status === 200 && !(await api(`${H}/GetHiddenNodes`)).body.some((n) => String(n.key) === key);
      report("HiddenContent hide/show", hiddenOk && shownOk ? "pass" : "FAIL", hiddenOk && shownOk ? "hidden, listed, shown" : `hide listed=${hiddenOk}, show=${shownOk}; hide said ${JSON.stringify(hideBody).slice(-160)}; list ${JSON.stringify(listed).slice(0, 200)}`);

      // ... and on one that does not: should decline with a message, not throw
      r = await api(`${H}/Hide`, { method: "POST", body: JSON.stringify({ nodes: [made.plainPage.id] }) });
      report("HiddenContent on a page type without umbracoNaviHide", r.status < 500 ? "pass" : "FAIL",
        `${r.status}: ${JSON.stringify(r.body).slice(0, 160)}`);

      // Restricted
      const g = { id: id(), name: probe };
      await must(await api(`${M}/member-group`, { method: "POST", body: JSON.stringify(g) }), "create member group");
      made.group = g.id;
      const R = "/umbraco/api/restricted";
      r = await api(`${R}/RestrictNode`, { method: "POST", body: JSON.stringify({ node: key, memberGroups: [probe], loginPage: key, errorPage: key }) });
      const got = (await api(`${R}/GetRestriction?node=${key}`)).body;
      const inList = ((await api(`${R}/GetRestrictedNodes`)).body || []).some((e) => String(e.node?.key) === key);
      const restrictOk = r.status === 200 && inList && JSON.stringify(got).includes(probe);
      r = await api(`${R}/UnrestrictNode?node=${key}`, { method: "DELETE" });
      const goneOk = r.status === 200 && !((await api(`${R}/GetRestrictedNodes`)).body || []).some((e) => String(e.node?.key) === key);
      report("Restricted restrict/unrestrict", restrictOk && goneOk ? "pass" : "FAIL",
        restrictOk && goneOk ? "restricted to a member group, listed, made public" : `restrict=${restrictOk} (${JSON.stringify(got).slice(0, 120)}), unrestrict=${goneOk}`);
    } finally {
      // A page type cannot be deleted while pages of it exist, so a failed page delete
      // would silently leave both behind. Every cleanup status is checked.
      const left = [];
      for (const d of made.docs) { const r = await api(`${M}/document/${d}`, { method: "DELETE" }); if (r.status >= 300) left.push(`page ${r.status}`); }
      for (const t of made.types) { const r = await api(`${M}/document-type/${t}`, { method: "DELETE" }); if (r.status >= 300) left.push(`page type ${r.status}`); }
      if (made.group) { const r = await api(`${M}/member-group/${made.group}`, { method: "DELETE" }); if (r.status >= 300) left.push(`member group ${r.status}`); }
      if (left.length) report("ContentActions cleanup", "FAIL", left.join(", "));
    }
  },

  /**
   * The public side: a probe template invokes every plugin view component on a published
   * page, which is then fetched anonymously. Each component must render or decline cleanly;
   * one that throws, or cannot be found, fails here instead of on someone's live page.
   */
  async FrontEnd() {
    const M = "/umbraco/management/api/v1";
    const probe = "auditProbe" + Date.now();
    const id = () => crypto.randomUUID();
    const made = {};
    const must = async (r, what) => { if (r.status >= 300) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`); return r; };
    const calls = [
      ["TwoFactor", "null"], ["AdminBar", "new { nodeId = Model.Id }"], ["Analytics", "new { nodeId = Model.Id }"],
      ["Blog", "null"], ["CopyValue", "null"], ["CustomLogin", "null"], ["DefaultValue", "null"], ["Faqs", "null"],
      ["HiddenContent", "null"], ["LgpdConsent", "null"], ["MemberGroups", "null"], ["MemberLogin", "null"],
      ["MemberRegistration", "null"], ["MemberTypes", "null"], ["MostViewed", "null"], ["NewsTicker", "null"],
      ["NewsletterSubscribe", "null"], ["OnOff", "null"], ["PasswordSettings", "null"], ["PhotoGallery", "null"],
      ["QuickPoll", "null"], ["Restricted", "null"], ["Rsvp", "new { eventId = 0 }"], ["Slider", "null"],
      ["StarRatings", "new { contentKey = Model.Key }"], ["Survey", "new { surveyId = 0 }"], ["Tweets", "null"],
      ["VisitorCounter", "null"],
    ];
    const content = `@inherits Umbraco.Cms.Web.Common.Views.UmbracoViewPage
@{ Layout = null; }
<!DOCTYPE html><html><head><title>${probe}</title></head><body>
@foreach (var (name, args) in new (string, object?)[] { ${calls.map(([n, a]) => `("${n}", ${a})`).join(", ")} })
{
    Microsoft.AspNetCore.Html.IHtmlContent? html = null; string? err = null;
    try { html = await Component.InvokeAsync(name, args ?? new { }); }
    catch (Exception ex) { err = ex.GetType().Name + ": " + ex.GetBaseException().Message; }
    if (err != null) { <section data-vc-error="@name">@err</section> }
    else { <section data-vc="@name">@html</section> }
}
</body></html>`;
    try {
      const tpl = { id: id(), name: probe, alias: probe, content };
      await must(await api(`${M}/template`, { method: "POST", body: JSON.stringify(tpl) }), "create template");
      made.template = tpl.id;
      const t = { id: id(), alias: probe, name: probe, icon: "icon-document", allowedAsRoot: true, variesByCulture: false,
        variesBySegment: false, isElement: false, allowedDocumentTypes: [], compositions: [], allowedTemplates: [{ id: tpl.id }],
        defaultTemplate: { id: tpl.id }, collection: null, description: null,
        cleanup: { preventCleanup: false, keepAllVersionsNewerThanDays: null, keepLatestVersionPerDayForDays: null }, containers: [], properties: [] };
      await must(await api(`${M}/document-type`, { method: "POST", body: JSON.stringify(t) }), "create page type");
      made.type = t.id;
      const d = { id: id(), parent: null, documentType: { id: t.id }, template: { id: tpl.id }, values: [], variants: [{ culture: null, segment: null, name: probe }] };
      await must(await api(`${M}/document`, { method: "POST", body: JSON.stringify(d) }), "create page");
      made.doc = d.id;
      await must(await api(`${M}/document/${d.id}/publish`, { method: "PUT", body: JSON.stringify({ publishSchedules: [{ culture: null }] }) }), "publish page");

      const urls = (await api(`${M}/document/urls?id=${d.id}`)).body;
      const path = urls?.[0]?.urlInfos?.[0]?.url ?? `/${probe.toLowerCase()}/`;
      let res, html = "";
      for (let i = 0; i < 10; i++) {          // the published cache can lag a moment behind publish
        res = await fetch(new URL(path, BASE).href, { redirect: "manual" });
        html = await res.text();
        if (res.status === 200 && html.includes("data-vc")) break;
        await new Promise((r) => setTimeout(r, 1000));
      }
      made.headers = Object.fromEntries(res.headers);
      if (res.status !== 200 || !html.includes("data-vc")) {
        report("FrontEnd page", "FAIL", `${path} answered ${res.status}: ${html.replace(/\s+/g, " ").slice(0, 300)}`);
        return;
      }
      report("FrontEnd page", "pass", `${path} served the probe template anonymously`);
      for (const [name] of calls) {
        const err = html.match(new RegExp(`data-vc-error="${name}">([\\s\\S]*?)</section>`));
        const ok = html.match(new RegExp(`data-vc="${name}">([\\s\\S]*?)</section>`));
        if (err) report(`view ${name}`, "FAIL", err[1].replace(/&#x27;|&quot;/g, "'").replace(/\s+/g, " ").slice(0, 220));
        else if (ok) report(`view ${name}`, "pass", `${ok[1].length} chars: ${ok[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 110)}`);
        else report(`view ${name}`, "FAIL", "no output for it at all");
      }
      // Security: response headers on a public page
      const h = made.headers;
      const want = ["x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "content-security-policy"];
      const missing = want.filter((k) => !h[k]);
      report("Security headers", missing.length ? "FAIL" : "pass",
        missing.length ? `missing ${missing.join(", ")}; got ${Object.keys(h).join(", ")}` : want.map((k) => `${k}: ${h[k]}`).join("; ").slice(0, 200));

      // VisitorCounter / MostViewed: what their components show must move after more visits
      const section = (html, n) => (html.match(new RegExp(`data-vc="${n}">([\\s\\S]*?)</section>`)) || [])[1]?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() ?? "";
      const before = { VisitorCounter: section(html, "VisitorCounter"), MostViewed: section(html, "MostViewed") };
      for (let i = 0; i < 3; i++) await fetch(new URL(path, BASE).href, { headers: { "user-agent": `Mozilla/5.0 auditProbe ${i}` } });
      await new Promise((r) => setTimeout(r, 3000));
      const after = await (await fetch(new URL(path, BASE).href)).text();
      for (const n of ["VisitorCounter", "MostViewed"]) {
        const a = section(after, n);
        report(`${n} records visits`, a !== before[n] ? "pass" : "FAIL", `before "${before[n].slice(0, 70)}" after "${a.slice(0, 70)}"`);
      }
      made.path = path;
      frontEndPage = made;
    } finally {
      const left = [];
      const del = async (u, what) => { const r = await api(u, { method: "DELETE" }); if (r.status >= 300) left.push(`${what} ${r.status}`); };
      if (made.doc) await del(`${M}/document/${made.doc}`, "page");
      if (made.type) await del(`${M}/document-type/${made.type}`, "page type");
      if (made.template) await del(`${M}/template/${made.template}`, "template");
      if (left.length) report("FrontEnd cleanup", "FAIL", left.join(", "));
    }
  },

  /** Anything named auditProbe still on the site is left over from a run; remove it. */
  async Residue() {
    const M = "/umbraco/management/api/v1";
    const name = (x) => x.name ?? x.variants?.[0]?.name ?? "";
    const list = async (u) => {
      const r = await api(`${M}/${u}`);
      if (r.status !== 200 || !Array.isArray(r.body?.items)) throw new Error(`listing ${u.split("?")[0]} answered ${r.status}`);
      return r.body.items.filter((x) => name(x).startsWith("auditProbe"));
    };
    const docs = await list("tree/document/root?skip=0&take=500");
    const types = await list("tree/document-type/root?skip=0&take=500&foldersOnly=false");
    const groups = await list("member-group?skip=0&take=500");
    const templates = await list("tree/template/root?skip=0&take=500");
    const found = docs.length + types.length + groups.length + templates.length;
    for (const d of docs) await api(`${M}/document/${d.id}`, { method: "DELETE" });
    for (const t of types) await api(`${M}/document-type/${t.id}`, { method: "DELETE" });
    for (const g of groups) await api(`${M}/member-group/${g.id}`, { method: "DELETE" });
    for (const t of templates) await api(`${M}/template/${t.id}`, { method: "DELETE" });
    report("no probe residue", found ? "FAIL" : "pass",
      found ? `removed ${docs.length} pages, ${types.length} page types, ${groups.length} member groups, ${templates.length} templates left by an earlier run` : "nothing named auditProbe on the site");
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
