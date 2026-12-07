/**
 * Presses the buttons on Umbraco 13 plugin dashboards - the part audit13.mjs does not cover,
 * since it only opens each one.
 *
 * Each dashboard's own AngularJS controller is instantiated under the running backoffice's
 * injector and its own scope functions are called (save, remove, ...). So the request that
 * goes out is the bundle's real one: its URL, method and payload shape, through the
 * backoffice's $http interceptors. A hand-written fetch would test none of that.
 *
 * Status alone is not a pass. $http follows a redirect, so a call that arrives anonymous
 * comes back as the login page with 200. Every response under /umbraco/backoffice/api/ is
 * therefore watched too, and a redirect, an HTML body, a 401/403/404/405 or a 5xx fails
 * the check.
 *
 * Writes are create -> read back -> delete -> read back, on records named audit-probe-<ts>,
 * cleaned up in the same check. Nothing that already exists is changed, except settings,
 * which are changed and restored. Never pressed: Backups restore, DictionaryManager import,
 * DefaultValue apply, 2fa disable, MemberRegistration approve, payment and messaging actions.
 *
 * Verdicts: pass | reached (the action ran and declined for a reason outside the plugin,
 * such as no SMTP server) | skipped (nothing on the test site to act on) | FAIL.
 *
 * Usage: tools/capture-dashboards/run-baseline.sh 13 actions13.mjs [check ...]
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://127.0.0.1:5001";
const USER = process.env.UMB_USER || "admin@splatdev.com";
const PASS = process.env.UMB_PASS;
const ONLY = process.argv.slice(2);
if (!PASS) { console.error("UMB_PASS not set"); process.exit(2); }

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
await page.goto(`${BASE}/umbraco`, { waitUntil: "networkidle", timeout: 180_000 });
await page.locator('input[name="username"], #umb-username').first().fill(USER, { timeout: 90_000 });
const pw = page.locator('input[name="password"], input[type="password"]').first();
await pw.fill(PASS);
await pw.press("Enter");
await page.waitForFunction(() => !!document.querySelector("#mainwrapper, .umb-app-header, umb-app-header"), null, { timeout: 120_000 });
await page.waitForTimeout(6000);
console.log("login: ok");

// Helpers every check uses, installed once into the backoffice page.
await page.evaluate(() => {
  const inj = angular.element(document.body).injector();
  const $http = inj.get("$http");
  window.confirm = () => true;
  window.prompt = () => "audit-probe";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__A = {
    inj,
    get: (n) => inj.get(n),
    probe: "audit-probe-" + Date.now(),
    /** A dashboard's controller on a fresh scope; the instance is scope.vm for controllerAs. */
    ctrl(name) {
      const s = inj.get("$rootScope").$new();
      s.vm = inj.get("$controller")(name, { $scope: s });
      return s;
    },
    /** Waits until every $http request has finished and the digest has run. */
    async settle() {
      for (let i = 0; i < 600; i++) {
        await sleep(100);
        if (!$http.pendingRequests.length) {
          await sleep(200);
          if (!$http.pendingRequests.length) return;
        }
      }
      throw new Error("requests never finished");
    },
    async firstContentNode() {
      const r = await $http.get("/umbraco/backoffice/umbracoapi/entity/GetChildren?id=-1&type=Document");
      return (r.data || [])[0] || null;
    },
  };
});

// ---- response watch ---------------------------------------------------------------------
let bad = [], trace = [];
page.on("response", async (res) => {
  const u = res.url();
  if (!u.includes("/umbraco/backoffice/")) return;
  const s = res.status();
  trace.push(res.text().then((t) => `      ${s} ${res.request().method()} ${u.replace(BASE, "").slice(0, 110)}  ${t.replace(/\s+/g, " ").slice(0, 160)}`,
    () => `      ${s} ${res.request().method()} ${u.replace(BASE, "")}`));
  if (!u.includes("/umbraco/backoffice/api/")) return;
  const type = (res.headers()["content-type"] || "").split(";")[0];
  const where = `${res.request().method()} ${u.replace(BASE, "").split("?")[0]}`;
  if (s >= 300 && s < 400) bad.push(`${s} redirect ${where} (arrived anonymous)`);
  else if ([401, 403, 404, 405].includes(s)) bad.push(`${s} ${where}`);
  else if (s >= 500) bad.push(`${s} ${where}`);
  else if (s < 300 && type === "text/html") bad.push(`${s} HTML ${where}`);
});

const results = [];
const report = async (name, verdict, detail) => {
  results.push({ name, verdict, detail });
  console.log(`${verdict.padEnd(8)} ${name}${detail ? ` - ${detail}` : ""}`);
  // A failure prints what the dashboard actually sent and got back.
  if (verdict === "FAIL") for (const line of await Promise.all(trace)) console.log(line);
};

/**
 * Runs one check in the page. The body returns { verdict?, detail } or throws with the
 * reason. `allow5xx` is for actions expected to fail outside the plugin (no SMTP server).
 */
async function check(name, body, { allow5xx = false, for: deps = null } = {}) {
  if (ONLY.length && !ONLY.includes(name) && !(deps && deps.some((d) => ONLY.includes(d)))) return;
  bad = []; trace = [];
  let out;
  try {
    out = await page.evaluate(`(async () => { const A = window.__A; ${body} })()`);
  } catch (e) {
    return await report(name, "FAIL", String(e.message || e).split("\n")[0].replace(/^page\.evaluate: (Error: )?/, "").slice(0, 200));
  }
  await page.waitForTimeout(300);
  const routing = bad.filter((b) => !(allow5xx && /^5\d\d /.test(b)));
  if (routing.length) return await report(name, "FAIL", routing.join("; "));
  await report(name, out?.verdict || "pass", out?.detail || "");
}

const need = `function need(cond, msg) { if (!cond) throw new Error(msg); }`;

// ---- checks -----------------------------------------------------------------------------

await check("CopyValue", `${need}
  const s = A.ctrl("CopyValueDashboardController"); await A.settle();
  s.newMapping();
  Object.assign(s.editingMapping, { name: A.probe, sourceDocTypeAlias: "auditProbe", targetDocTypeAlias: "auditProbe" });
  s.saveMapping(); await A.settle();
  const m = s.mappings.find((x) => x.name === A.probe);
  need(m, "saved mapping not in the list");
  s.deleteMapping(m); await A.settle();
  need(!s.mappings.some((x) => x.name === A.probe), "mapping still listed after delete");
  return { detail: "create, list, delete" };`);

await check("OnOff", `${need}
  const s = A.ctrl("OnOffDashboardController"); await A.settle();
  s.newFeature();
  Object.assign(s.editingFeature, { name: A.probe, alias: A.probe, description: "audit" });
  s.saveFeature(); await A.settle();
  let f = s.features.find((x) => x.alias === A.probe);
  need(f, "saved feature not in the list");
  s.toggleFeature(f); await A.settle();
  f = s.features.find((x) => x.alias === A.probe);
  need(f && f.isEnabled, "toggle did not enable it");
  s.deleteFeature(f); await A.settle();
  need(!s.features.some((x) => x.alias === A.probe), "feature still listed after delete");
  return { detail: "create, enable, delete" };`);

await check("DefaultValue", `${need}
  const s = A.ctrl("splatDev.DefaultValue.DashboardController"); await A.settle();
  s.add();
  Object.assign(s.form, { documentTypeAlias: "auditProbe", propertyAlias: A.probe, defaultValue: "x" });
  s.save(); await A.settle();
  need(!s.loadError, s.loadError);
  const r = s.rules.find((x) => x.propertyAlias === A.probe);
  need(r, "saved rule not in the list");
  s.remove(r); await A.settle();
  need(!s.rules.some((x) => x.propertyAlias === A.probe), "rule still listed after delete");
  return { detail: "create, list, delete" };`);

await check("DictionaryManager", `${need}
  const s = A.ctrl("DictionaryManagerDashboardController"); await A.settle();
  need(s.languages.length, "no languages loaded");
  s.newItem.key = A.probe;
  s.create(); await A.settle();
  need(!s.message || s.message.type !== "error", s.message && s.message.text);
  const it = s.items.find((x) => x.key === A.probe);
  need(it, "created item not in the list");
  it.translations = it.translations || {};
  it.translations[s.languages[0]] = "audit";
  s.saveTranslation(it, s.languages[0]); await A.settle();
  need(s.message && s.message.type === "success", "translation save: " + (s.message && s.message.text));
  s.remove(A.probe); await A.settle();
  need(!s.items.some((x) => x.key === A.probe), "item still listed after delete");
  return { detail: "create, translate, delete" };`);

await check("ToastNotifications", `${need}
  const s = A.ctrl("ToastNotificationsDashboardController"); await A.settle();
  s.draft.title = A.probe; s.draft.body = "audit";
  s.save(); await A.settle();
  need(s.msg && s.msg.ok, "create: " + (s.msg && s.msg.text));
  let t = s.toasts.find((x) => x.title === A.probe);
  need(t, "created toast not in the list");
  s.edit(t); s.draft.body = "audit edited";
  s.save(); await A.settle();
  t = s.toasts.find((x) => x.title === A.probe);
  need(t && t.body === "audit edited", "update did not stick");
  s.remove(t); await A.settle();
  need(!s.toasts.some((x) => x.title === A.probe), "toast still listed after delete");
  return { detail: "create, update, delete" };`);

await check("Lgpd", `${need}
  const s = A.ctrl("LgpdDashboardController"); await A.settle();
  s.novaOperacao();
  Object.assign(s.opDraft, { nome: A.probe, finalidade: "auditoria", categoriasDados: "nenhum", retencao: "0 dias" });
  s.salvarOperacao(); await A.settle();
  need(s.msg && s.msg.ok, "save: " + (s.msg && s.msg.texto));
  const o = s.operacoes.find((x) => x.nome === A.probe);
  need(o, "saved operation not in the register");
  s.removerOperacao(o); await A.settle();
  need(!s.operacoes.some((x) => x.nome === A.probe), "operation still listed after delete");
  return { detail: "create, list, delete" };`);

// "Create group" makes a backoffice *user* group (the README: "Create and edit user groups"),
// so it is read back and removed through Umbraco's user group API.
await check("MemberGroups", `${need}
  const s = A.ctrl("MemberGroupsDashboardController"); await A.settle();
  const $http = A.get("$http"), groups = "/umbraco/backoffice/umbracoapi/usergroups/";
  s.newGroupModel.name = A.probe;
  s.createGroup(); await A.settle();
  need(s.result && s.result.success, "create: " + (s.result && s.result.message));
  const mine = (await $http.get(groups + "GetUserGroups")).data.filter((g) => g.name === A.probe);
  need(mine.length === 1, "created user group not found");
  await $http.post(groups + "PostDeleteUserGroups?userGroupIds=" + mine[0].id);
  need(!(await $http.get(groups + "GetUserGroups")).data.some((g) => g.name === A.probe), "cleanup failed");
  return { detail: "create user group, read back (removed through Umbraco)" };`);

await check("CustomLogin", `${need}
  const s = A.ctrl("CustomLoginDashboardController"); await A.settle();
  const before = angular.copy(s.settings);
  s.settings.brandName = A.probe;
  s.save(); await A.settle();
  need(s.message && s.message.type === "success", "save failed");
  s.load(); await A.settle();
  need(s.settings.brandName === A.probe, "saved value not read back");
  s.settings = before; s.save(); await A.settle();
  return { detail: "save, read back, restore" };`);

await check("GoogleAnalytics", `${need}
  const s = A.ctrl("GoogleAnalyticsDashboardController"); await A.settle();
  const before = angular.copy(s.settings);
  s.settings.measurementId = "G-AUDITPROBE";
  s.save(); await A.settle();
  need(s.message && s.message.type === "success", "save failed");
  const again = A.ctrl("GoogleAnalyticsDashboardController"); await A.settle();
  need(again.settings.measurementId === "G-AUDITPROBE", "saved value not read back");
  again.settings = before; again.save(); await A.settle();
  return { detail: "save, read back, restore" };`);

await check("PasswordSettings", `${need}
  const s = A.ctrl("PasswordSettingsDashboardController"); await A.settle();
  need(s.policy, "policy did not load");
  const before = JSON.stringify(s.policy);
  s.savePolicy(); await A.settle();
  need(s.successMessage, "save: " + s.errorMessage);
  s.loadPolicy(); await A.settle();
  need(JSON.stringify(s.policy) === before, "policy changed on an unchanged save");
  s.testPassword = "short";
  s.validatePassword(); await A.settle();
  need(s.validationResult, "validate returned nothing");
  return { detail: "save unchanged, read back, validate" };`);

await check("Smtp", `${need}
  const s = A.ctrl("SmtpDashboardController"); await A.settle();
  need(s.settings, "settings did not load: " + s.loadError);
  s.recipient = "audit-probe@example.com";
  s.sendTest(); await A.settle();
  need(s.result, "no result");
  need(!/^HTTP /.test(s.result.error || ""), "request failed: " + s.result.error);
  return s.result.success ? { detail: "sent" }
    : { verdict: "reached", detail: "the action ran; sending failed: " + String(s.result.error || s.result.message).slice(0, 90) };`,
  { allow5xx: true });

await check("CacheManager", `${need}
  const c = A.get("cacheResources");
  await c.clearCache();
  await c.refreshCache();
  const t = (await c.getLatestTask()).data;
  const st = (await c.getStats()).data;
  need(st !== undefined, "no statistics");
  return { detail: "clear, refresh, last task, statistics" };`);

await check("Backups", `${need}
  const s = A.ctrl("Backups.DashboardController"); await A.settle();
  s.newBackup.name = A.probe; s.newBackup.scope = 1; s.newBackup.compress = true;
  s.createBackup(); await A.settle();
  const b = s.backups.find((x) => x.name === A.probe);
  need(b, "no backup named " + A.probe + " - listed: " + s.backups.map((x) => x.name).join(", "));
  s.deleteBackup(b.name); await A.settle();
  need(!s.backups.some((x) => x.name === b.name), "backup still listed after delete");
  return { detail: "create (content only), list, delete the probe backup" };`);

await check("Dropzone", `${need}
  const s = A.ctrl("DropzoneController"); await A.settle();
  const vm = s.vm;
  const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
  vm.onFilesSelected([new File([png], A.probe + ".png", { type: "image/png" })]);
  need(!vm.queue[0].error, "rejected before upload: " + vm.queue[0].error);
  vm.uploadAll(); await A.settle();
  need(vm.queue[0].done, "upload: " + vm.queue[0].error);
  const m = vm.mediaItems.find((x) => (x.name || "").indexOf(A.probe) === 0);
  need(m, "uploaded media not in the list");
  vm.deleteItem(m.key || m.mediaKey); await A.settle();
  need(!vm.mediaItems.some((x) => (x.name || "").indexOf(A.probe) === 0), "media still listed after delete");
  return { detail: "upload, list, delete" };`);

// The destination folder now travels in Upload.upload's `fields`; check it arrives.
await check("DropzoneFolder", `${need}
  const $http = A.get("$http"), media = "/umbraco/backoffice/umbracoapi/media/";
  const folder = (await $http.post(media + "PostAddFolder", { parentId: -1, name: A.probe })).data;
  need(folder && folder.id, "could not create a probe folder");
  try {
    const s = A.ctrl("DropzoneController"); await A.settle();
    const vm = s.vm;
    vm.parentFolder = { key: folder.key || folder.udi, name: folder.name };
    const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
    vm.onFilesSelected([new File([png], A.probe + "-in-folder.png", { type: "image/png" })]);
    vm.uploadAll(); await A.settle();
    need(vm.queue[0].done, "upload: " + vm.queue[0].error);
    const kids = (await $http.get("/umbraco/backoffice/umbracoapi/entity/GetChildren?id=" + folder.id + "&type=Media")).data || [];
    need(kids.some((k) => (k.name || "").indexOf(A.probe) === 0), "uploaded file is not inside the chosen folder");
    return { detail: "uploaded into a chosen folder, found there" };
  } finally {
    for (let i = 0; i < 2; i++) await $http.post(media + "DeleteById?id=" + folder.id).catch(() => {});
  }`);

// The site has no pages of its own, so one is made: a template that invokes every plugin
// view component, a page type with umbracoNaviHide that allows it, and a published page.
// HiddenContent, Restricted and FrontEnd act on it; Unseed removes all three.
const VIEW_CALLS = [
  ["TwoFactor", "null"], ["AdminBar", "new { nodeId = Model.Id }"], ["Analytics", "new { nodeId = Model.Id }"],
  ["Blog", "null"], ["CopyValue", "null"], ["CustomLogin", "null"], ["DefaultValue", "null"], ["Faqs", "null"],
  ["HiddenContent", "null"], ["LgpdConsent", "null"], ["MemberGroups", "null"], ["MemberLogin", "null"],
  ["MemberRegistration", "null"], ["MemberTypes", "null"], ["MostViewed", "null"], ["NewsTicker", "null"],
  ["NewsletterSubscribe", "null"], ["OnOff", "null"], ["PasswordSettings", "null"], ["PhotoGallery", "null"],
  ["QuickPoll", "null"], ["Restricted", "null"], ["Rsvp", "new { eventId = 0 }"], ["Slider", "null"],
  ["StarRatings", "new { contentKey = Model.Key }"], ["Survey", "new { surveyId = 0 }"], ["Tweets", "null"],
  ["VisitorCounter", "null"],
];
const PROBE_TEMPLATE = `@inherits Umbraco.Cms.Web.Common.Views.UmbracoViewPage
@{ Layout = null; }
<!DOCTYPE html><html><head><title>audit probe</title></head><body>
@foreach (var (name, args) in new (string, object?)[] { ${VIEW_CALLS.map(([n, a]) => `("${n}", ${a})`).join(", ")} })
{
    Microsoft.AspNetCore.Html.IHtmlContent? html = null; string? err = null;
    try { html = await Component.InvokeAsync(name, args ?? new { }); }
    catch (Exception ex) { err = ex.GetType().Name + ": " + ex.GetBaseException().Message; }
    if (err != null) { <section data-vc-error="@name">@err</section> }
    else { <section data-vc="@name">@html</section> }
}
</body></html>`;

await check("Seed", `${need}
  const alias = A.probe.replace(/-/g, "");
  const tplR = A.get("templateResource"), ctR = A.get("contentTypeResource"), cR = A.get("contentResource");
  A.seed = {};
  const tpl = await tplR.getScaffold(-1);
  Object.assign(tpl, { name: alias, alias, content: ${JSON.stringify(PROBE_TEMPLATE)} });
  const savedTpl = await tplR.save(tpl);
  A.seed.template = savedTpl.id;
  const ct = await ctR.getScaffold(-1);
  Object.assign(ct, { name: alias, alias, allowAsRoot: true, allowedTemplates: [savedTpl], defaultTemplate: savedTpl, icon: "icon-document" });
  ct.groups = [{ name: "Content", alias: "content", sortOrder: 0, type: 0, properties: [{ alias: "umbracoNaviHide", label: "Hide",
    description: "", dataTypeId: -49, validation: { mandatory: false, pattern: null }, sortOrder: 0, labelOnTop: false,
    allowCultureVariant: false, allowSegmentVariant: false }] }];
  const savedCt = await ctR.save(ct, [], []);
  A.seed.type = savedCt.id;
  // Saving the page type leaves the template holding Umbraco's default body, so the probe
  // body is written after it and read back.
  const t2 = await tplR.getById(savedTpl.id);
  t2.content = ${JSON.stringify(PROBE_TEMPLATE)};
  await tplR.save(t2);
  need(((await tplR.getById(savedTpl.id)).content || "").includes("data-vc"), "template body did not save");
  const c = await cR.getScaffold(-1, alias);
  c.variants[0].name = A.probe; c.variants[0].save = true; c.variants[0].publish = true;
  const saved = await cR.publish(c, true, [], false);
  A.seed.doc = saved.id; A.seed.key = saved.key; A.seed.name = A.probe;
  const $http = A.get("$http");
  const g = (await $http.post("/umbraco/backoffice/umbracoapi/membergroup/PostSave", { id: 0, name: A.probe })).data;
  need(g && g.id, "member group was not created");
  A.seed.group = { id: g.id, key: g.key, name: g.name };
  A.seed.url = (saved.urls && saved.urls[0] && saved.urls[0].text) || ("/" + A.probe + "/");
  need(saved.id, "page was not created");
  return { detail: "template, page type and published page '" + A.probe + "' at " + A.seed.url };`, { for: ["HiddenContent", "Restricted", "FrontEnd"] });

await check("HiddenContent", `${need}
  const node = (A.seed && A.seed.key) ? A.seed : await A.firstContentNode();
  if (!node) return { verdict: "skipped", detail: "the test site has no content" };
  const s = A.ctrl("HiddenContentDashboardController"); await A.settle();
  if (s.hidden.some((h) => String(h.key) === String(node.key))) return { verdict: "skipped", detail: "first node already hidden" };
  s.selection = [{ key: node.key, name: node.name }];
  s.hide(); await A.settle();
  need(s.result && s.result.success !== false, "hide: " + (s.result && s.result.message));
  const h = s.hidden.find((x) => String(x.key) === String(node.key));
  need(h, "hidden node not listed");
  s.restoreOne(h); await A.settle();
  need(!s.hidden.some((x) => String(x.key) === String(node.key)), "node still hidden after restore");
  return { detail: "hide, list, show '" + node.name + "'" };`);

await check("Restricted", `${need}
  const node = (A.seed && A.seed.key) ? A.seed : await A.firstContentNode();
  if (!node) return { verdict: "skipped", detail: "the test site has no content" };
  const s = A.ctrl("RestrictedDashboardController"); await A.settle();
  if ((s.restricted || []).some((e) => String(e.node.key) === String(node.key))) return { verdict: "skipped", detail: "first node already restricted" };
  s.node = { key: node.key, name: node.name };
  if (A.seed && A.seed.group) s.groups = [{ key: A.seed.group.key, name: A.seed.group.name }];
  s.loginPage = { key: node.key, name: node.name };
  s.errorPage = { key: node.key, name: node.name };
  s.save(); await A.settle();
  need(s.result && s.result.success !== false, "restrict: " + (s.result && s.result.message));
  const e = (s.restricted || []).find((x) => String(x.node.key) === String(node.key));
  need(e, "restricted node not listed");
  s.remove(e); await A.settle();
  need(!(s.restricted || []).some((x) => String(x.node.key) === String(node.key)), "still restricted after remove");
  return { detail: "restrict, list, unrestrict '" + node.name + "'" };`);

// FrontEnd: the seeded page fetched anonymously, as a visitor would.
if (!ONLY.length || ONLY.includes("FrontEnd")) {
  const seed = await page.evaluate(() => window.__A.seed || null);
  if (!seed || !seed.url) await report("FrontEnd page", "FAIL", "no seeded page to fetch");
  else {
    const url = new URL(seed.url, BASE).href;
    let res, html = "";
    for (let i = 0; i < 10; i++) {
      res = await fetch(url, { redirect: "manual" }); html = await res.text();
      if (res.status === 200 && html.includes("data-vc")) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (res.status !== 200 || !html.includes("data-vc")) await report("FrontEnd page", "FAIL", `${seed.url} answered ${res.status} (${html.length} bytes; ${[...res.headers].map(([k, v]) => k + "=" + v.slice(0, 40)).join(", ")}): ${html.replace(/\s+/g, " ").slice(0, 300)}`);
    else {
      await report("FrontEnd page", "pass", `${seed.url} served the probe template anonymously`);
      for (const [name] of VIEW_CALLS) {
        const err = html.match(new RegExp(`data-vc-error="${name}">([\\s\\S]*?)</section>`));
        const ok = html.match(new RegExp(`data-vc="${name}">([\\s\\S]*?)</section>`));
        if (err) await report(`view ${name}`, "FAIL", err[1].replace(/&#x27;|&quot;/g, "'").replace(/\s+/g, " ").slice(0, 220));
        else if (ok) await report(`view ${name}`, "pass", `${ok[1].length} chars: ${ok[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 110)}`);
        else await report(`view ${name}`, "FAIL", "no output for it at all");
      }
      const h = Object.fromEntries(res.headers);
      const want = ["x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "content-security-policy"];
      const missing = want.filter((k) => !h[k]);
      await report("Security headers", missing.length ? "FAIL" : "pass", missing.length ? `missing ${missing.join(", ")}; got ${Object.keys(h).join(", ")}` : "all five present");
    }
  }
}

if (process.env.KEEP_SEED) console.log("KEEP_SEED: seeded page left in place");
else await check("Unseed", `
  if (!A.seed) return { verdict: "skipped", detail: "nothing was seeded" };
  const left = [];
  const cR = A.get("contentResource"), ctR = A.get("contentTypeResource"), tplR = A.get("templateResource");
  const del = async (what, f) => { try { await f(); } catch (e) { left.push(what + " " + ((e && e.status) || (e && e.message) || e)); } };
  if (A.seed.doc) { await del("page", () => cR.deleteById(A.seed.doc)); await del("page from recycle bin", () => cR.deleteById(A.seed.doc)); }
  if (A.seed.type) await del("page type", () => ctR.deleteById(A.seed.type));
  if (A.seed.template) await del("template", () => tplR.deleteById(A.seed.template));
  if (A.seed.group) await del("member group", () => A.get("$http").post("/umbraco/backoffice/umbracoapi/membergroup/DeleteById?id=" + A.seed.group.id));
  A.seed = null;
  if (left.length) throw new Error("left behind: " + left.join(", "));
  return { detail: "page, page type, template and member group removed" };`, { for: ["HiddenContent", "Restricted", "FrontEnd"] });

await check("Residue", `
  const $http = A.get("$http");
  const kids = async (id) => ((await $http.get("/umbraco/backoffice/umbracoapi/entity/GetChildren?id=" + id + "&type=Media")).data || [])
    .filter((x) => /^audit-probe/.test(x.name || ""));
  const groups = ((await $http.get("/umbraco/backoffice/umbracoapi/usergroups/GetUserGroups")).data || []).filter((g) => /^audit-probe/.test(g.name));
  const docs = async (id) => ((await $http.get("/umbraco/backoffice/umbracoapi/entity/GetChildren?id=" + id + "&type=Document")).data || []).filter((x) => /^audit-?probe/i.test(x.name || ""));
  const all = async (type) => ((await $http.get("/umbraco/backoffice/umbracoapi/entity/GetAll?type=" + type)).data || []).filter((x) => /^audit-?probe/i.test(x.name || ""));
  const left = [...(await docs(-1)).map((x) => "page " + x.name), ...(await docs(-20)).map((x) => "content recycle bin " + x.name),
    ...(await all("DocumentType")).map((x) => "page type " + x.name), ...(await all("MemberGroup")).map((x) => "member group " + x.name), ...(await all("Template")).map((x) => "template " + x.name),
    ...(await kids(-1)).map((x) => "media " + x.name), ...(await kids(-21)).map((x) => "recycle bin " + x.name), ...groups.map((g) => "user group " + g.name)];
  if (left.length) {
    // Remove what an earlier run left, then still fail: a probe that leaves residue is a bug.
    const U = "/umbraco/backoffice/umbracoapi/";
    const quiet = (p) => p.catch(() => {});
    for (const d of [...(await docs(-1)), ...(await docs(-20))]) { await quiet($http.post(U + "content/DeleteById?id=" + d.id)); await quiet($http.post(U + "content/DeleteById?id=" + d.id)); }
    for (const t of await all("DocumentType")) await quiet($http.post(U + "contenttype/DeleteById?id=" + t.id));
    for (const t of await all("Template")) await quiet($http.post(U + "template/DeleteById?id=" + t.id));
    for (const g of await all("MemberGroup")) await quiet($http.post(U + "membergroup/DeleteById?id=" + g.id));
    throw new Error("left behind (now removed): " + left.join(", "));
  }
  return { detail: "nothing named audit-probe in content, page types, templates, media, the recycle bins or user groups" };`);

// Property editors: each plugin alias must be one Umbraco offers when creating a data type,
// and its view must compile and render under a stand-in property model without an error.
// CopyValue's manifest registration was removed in v2.15.0, leaving only its [DataEditor].
{
  // The editor list Umbraco returns carries no view path, so each comes from the plugin's
  // own [DataEditor] attribute or package.manifest entry.
  const VIEWS = {
    "SplatDev.CopyValue": "/App_Plugins/CopyValue/angular/copyvalue.propertyeditor.html",
    "UmbracoCms.CharLimit": "/App_Plugins/CharLimit/view.html",
    "splatDev.DefaultValue": "/App_Plugins/DefaultValue/angular/defaultvalue.html",
    "OnOffButtonEditor": "/App_Plugins/OnOff/views/edit.html",
    "AdPreview": null,
    "svgCustomView": "/App_Plugins/SvgCustomViewer/view.html",
  };
  const ALIASES = Object.keys(VIEWS);
  const errors = [];
  const onErr = (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); };
  const onPageErr = (e) => errors.push(String(e).slice(0, 160));
  const on404 = (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.request().method()} ${r.url().replace(BASE, "")}`); };
  page.on("console", onErr); page.on("pageerror", onPageErr); page.on("response", on404);
  const editors = await page.evaluate(async () =>
    (await window.__A.get("$http").get("/umbraco/backoffice/umbracoapi/datatype/GetAllPropertyEditors")).data
      .map((e) => ({ alias: e.alias, view: e.view, name: e.name })));
  for (const alias of ALIASES) {
    if (ONLY.length && !ONLY.includes(alias) && !ONLY.includes("PropertyEditors")) continue;
    const ed = editors.find((e) => e.alias === alias);
    if (!ed) { await report(`editor ${alias}`, "skipped", "not registered on Umbraco 13"); continue; }
    errors.length = 0;
    const out = await page.evaluate(async (view) => {
      const A = window.__A;
      document.getElementById("audit-editor")?.remove();
      const host = document.createElement("div");
      host.id = "audit-editor";
      host.innerHTML = '<div ng-include="view"></div>';
      document.body.appendChild(host);
      const scope = A.get("$rootScope").$new();
      scope.view = view;
      scope.model = { alias: "auditProbe", label: "Audit probe", value: null, config: {}, culture: null, validation: {} };
      A.get("$compile")(host)(scope); scope.$apply();
      await A.settle(); await new Promise((r) => setTimeout(r, 800));
      const inner = host.firstElementChild;
      const html = inner ? inner.innerHTML.length : 0, text = host.innerText.replace(/\s+/g, " ").trim().slice(0, 80);
      host.remove();
      return { html, text };
    }, VIEWS[alias]);
    const bad = errors.filter((e) => !/favicon|^Failed to load resource/.test(e));
    await report(`editor ${alias}`, bad.length ? "FAIL" : out.html > 60 ? "pass" : "FAIL",
      bad.length ? bad.join("; ") : `registered, view renders (${out.html} chars)${out.text ? `: "${out.text}"` : ""}`);
  }
  page.off("console", onErr); page.off("pageerror", onPageErr); page.off("response", on404);
}

await browser.close();
const failed = results.filter((r) => r.verdict === "FAIL");
console.log(`\n${results.length} checks: ${results.filter((r) => r.verdict === "pass").length} pass, `
  + `${results.filter((r) => r.verdict === "reached").length} reached, `
  + `${results.filter((r) => r.verdict === "skipped").length} skipped, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
