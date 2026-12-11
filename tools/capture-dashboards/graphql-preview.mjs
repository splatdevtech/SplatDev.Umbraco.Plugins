/**
 * Proves the GraphQL kit fields stay published-only inside a backoffice preview session.
 *
 *   GRAPHQL_SMOKE_FIXTURE=1 tools/capture-dashboards/run-baseline.sh 17 graphql-preview.mjs
 *
 * Logs in to the Umbraco 17 backoffice, enters preview through the Management API (which sets the
 * httpOnly UMB_PREVIEW cookie), then queries /graphql from the same browser context, so the backoffice
 * auth cookie and the preview cookie both travel with the request. The unpublished fixture nodes seeded
 * by test-environments/Umbraco17.Baseline/Fixtures/GraphQLSmokeFixtureComposer.cs must still be absent.
 *
 * The cookie existing proves nothing about how /graphql treats the request, so there are positive
 * controls on the same request path, through the fixture's test-site-only `fixturePreviewProbe` field:
 *   - in this jar, the /graphql request itself is in preview (UmbracoContext.InPreviewMode), and the
 *     tree traversal the kit uses does see the draft course - so the kit hiding it is the kit's doing;
 *   - in a fresh jar with no cookies the same probe says "not in preview", so the probe can fail.
 * If the jar's request were not in preview, the absent-draft checks would be vacuous; the control
 * fails in that case rather than letting them pass.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://127.0.0.1:5000";
const USER = process.env.UMB_USER || "admin@splatdev.com";
const PASS = process.env.UMB_PASS;
if (!PASS) { console.error("UMB_PASS not set"); process.exit(2); }

let fails = 0;
const result = (ok, name, detail = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? ` :: ${detail}` : ""}`);
};

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
try {
  await page.goto(`${BASE}/umbraco`, { waitUntil: "load", timeout: 180_000 });
  const userBox = page.locator('input[name="username"], input[type="email"]').first();
  await userBox.waitFor({ state: "visible", timeout: 90_000 });
  await userBox.fill(USER);
  await page.locator('input[name="password"], input[type="password"]').first().fill(PASS);
  await page.locator('button[type="submit"], uui-button[type="submit"]').first().click();
  await page.waitForURL(/\/umbraco\/section\//, { timeout: 120_000 });
  await page.waitForTimeout(2000);

  const enter = await page.evaluate(async (base) => {
    const r = await fetch(`${base}/umbraco/management/api/v1/preview`, {
      method: "POST", credentials: "include", headers: { Authorization: "Bearer [redacted]" },
    });
    return r.status;
  }, BASE);
  const cookies = await context.cookies(BASE);
  const preview = cookies.find((c) => c.name === "UMB_PREVIEW");
  result(enter < 300 && !!preview, "entered preview: UMB_PREVIEW cookie set",
    `POST /preview -> ${enter}; cookies: ${cookies.map((c) => c.name).join(", ")}`);

  const gql = (query) => page.evaluate(async ([base, query]) => {
    const r = await fetch(`${base}/graphql`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query }),
    });
    return { status: r.status, body: await r.json() };
  }, [BASE, query]);

  const probe = await gql("{ fixturePreviewProbe { inPreviewMode traversalSeesDraftCourse } }");
  const p = probe.body.data?.fixturePreviewProbe;
  result(p?.inPreviewMode === true,
    "control: this jar's /graphql request is in preview (UmbracoContext.InPreviewMode)", JSON.stringify(probe.body));
  result(p?.traversalSeesDraftCourse === true,
    "control: in preview the kit's tree traversal sees the draft course", JSON.stringify(probe.body));

  const fresh = await browser.newContext();
  const anon = await fresh.request.post(`${BASE}/graphql`, {
    data: { query: "{ fixturePreviewProbe { inPreviewMode traversalSeesDraftCourse } }" },
  });
  const a = (await anon.json()).data?.fixturePreviewProbe;
  result(a?.inPreviewMode === false && a?.traversalSeesDraftCourse === false,
    "control: a cookie-less /graphql request is not in preview and the traversal hides the draft", JSON.stringify(a));
  await fresh.close();

  const courses = await gql("{ courses { name } }");
  const names = (courses.body.data?.courses || []).map((c) => c.name);
  result(JSON.stringify(names) === JSON.stringify(["Course Bilingual", "Course English Only"]),
    "preview session: en-US courses are still only the published two", JSON.stringify(courses.body));

  const pt = await gql('{ courses(culture: "pt-BR") { name } }');
  const ptNames = (pt.body.data?.courses || []).map((c) => c.name);
  result(JSON.stringify(ptNames) === JSON.stringify(["Curso Bilingue"]),
    "preview session: saved-only pt-BR variant still absent", JSON.stringify(pt.body));

  const t = await gql("{ testimonials { authorName } }");
  const authors = (t.body.data?.testimonials || []).map((x) => x.authorName);
  result(JSON.stringify(authors) === JSON.stringify(["Ada Published"]),
    "preview session: unpublished invariant testimonial still absent", JSON.stringify(t.body));

  await page.evaluate(async (base) => {
    await fetch(`${base}/umbraco/management/api/v1/preview`, {
      method: "DELETE", credentials: "include", headers: { Authorization: "Bearer [redacted]" },
    });
  }, BASE);
} catch (e) {
  result(false, "preview check ran", e.message);
} finally {
  await browser.close();
}
process.exit(fails ? 1 : 0);
