/**
 * Proves the GraphQL kit fields stay published-only inside a backoffice preview session.
 *
 *   GRAPHQL_SMOKE_FIXTURE=1 tools/capture-dashboards/run-baseline.sh 17 graphql-preview.mjs
 *
 * Logs in to the Umbraco 17 backoffice, enters preview through the Management API (which sets the
 * httpOnly UMB_PREVIEW cookie), asserts the cookie exists - without it the rest proves nothing -
 * then queries /graphql from the same browser context, so the backoffice auth cookie and the
 * preview cookie both travel with the request. The unpublished fixture nodes seeded by
 * test-environments/Umbraco17.Baseline/Fixtures/GraphQLSmokeFixtureComposer.cs must still be absent.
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
