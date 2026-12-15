import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, settle, deferred, type LitEl } from "./helpers";

// Only gql is replaced: the real GqlController, query constants and sd-* elements are used.
vi.mock("@splatdev/themes-core", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, gql: vi.fn() };
});

import { gql, CASE_STUDIES, ARTICLES } from "@splatdev/themes-core";
import "../corporate";

const gqlMock = gql as unknown as ReturnType<typeof vi.fn>;

const WORK_ATTRS = {
  industries: "Finance, Retail,Finance, ",
  first: "6",
  "all-label": "All work",
  "filter-label": "Filter by industry",
  "error-label": "Could not load case studies",
  "empty-label": "No case studies in this industry yet",
};
const SERVER_CARDS = `
  <h2 slot="title">Selected work</h2>
  <a data-case slot="items" href="/work/a">A</a>
  <a data-case slot="items" href="/work/b">B</a>`;

const study = (key: string, name: string, industry: string) =>
  ({ key, name, url: `/work/${key}`, industry, summary: `${name} summary`, imageUrl: null });

function work(el: LitEl) {
  const root = el.shadowRoot!;
  return {
    buttons: () => [...root.querySelectorAll<HTMLButtonElement>(".filters button")],
    button: (label: string) => [...root.querySelectorAll<HTMLButtonElement>(".filters button")].find((b) => b.textContent!.trim() === label)!,
    server: () => root.querySelector<HTMLElement>(".server")!,
    results: () => [...root.querySelectorAll<HTMLAnchorElement>(".results a[data-case]")],
    resultsWrap: () => root.querySelector<HTMLElement>(".results")!,
    status: () => root.querySelector<HTMLElement>('[role="status"]')!,
  };
}

beforeEach(() => {
  gqlMock.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("corp-work", () => {
  it("renders one filter per distinct industry after the all-label, in a labelled group", async () => {
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);
    expect(w.buttons().map((b) => b.textContent!.trim())).toEqual(["All work", "Finance", "Retail"]);
    expect(el.shadowRoot!.querySelector(".filters")!.getAttribute("role")).toBe("group");
    expect(el.shadowRoot!.querySelector(".filters")!.getAttribute("aria-label")).toBe("Filter by industry");
    expect(w.button("All work").getAttribute("aria-pressed")).toBe("true");
    expect(w.button("Finance").getAttribute("aria-pressed")).toBe("false");
    expect(gqlMock).not.toHaveBeenCalled();
  });

  it("shows industry-labels on the buttons and queries with the stored value", async () => {
    gqlMock.mockResolvedValue({ caseStudies: [study("r1", "Shop", "Retail")] });
    const el = await mount("corp-work", { ...WORK_ATTRS, industries: "Retail,Health", "industry-labels": "Varejo,Saúde" }, SERVER_CARDS);
    const w = work(el);
    expect(w.buttons().map((b) => b.textContent!.trim())).toEqual(["All work", "Varejo", "Saúde"]);
    w.button("Varejo").click();
    await settle(el);
    expect(gqlMock).toHaveBeenCalledWith(CASE_STUDIES, { industry: "Retail", first: 6 }, expect.anything());
    expect(w.button("Varejo").getAttribute("aria-pressed")).toBe("true");
    expect(w.results()[0].querySelector("[data-industry]")!.textContent!.trim()).toBe("Varejo");
  });

  it("falls back to the value when a label is missing or blank", async () => {
    const el = await mount("corp-work", { ...WORK_ATTRS, industries: "Retail,Health,Finance", "industry-labels": "Varejo, " }, SERVER_CARDS);
    expect(work(el).buttons().map((b) => b.textContent!.trim())).toEqual(["All work", "Varejo", "Health", "Finance"]);
  });

  it("shows the values when industry-labels is absent", async () => {
    gqlMock.mockResolvedValue({ caseStudies: [study("h1", "Clinic", "Health")] });
    const el = await mount("corp-work", { ...WORK_ATTRS, industries: "Health" }, SERVER_CARDS);
    const w = work(el);
    expect(w.buttons().map((b) => b.textContent!.trim())).toEqual(["All work", "Health"]);
    w.button("Health").click();
    await settle(el);
    expect(w.results()[0].querySelector("[data-industry]")!.textContent!.trim()).toBe("Health");
  });

  it("renders no filter when industries is empty", async () => {
    const el = await mount("corp-work", { "all-label": "All" }, SERVER_CARDS);
    expect(el.shadowRoot!.querySelector(".filters")).toBeNull();
  });

  it("keeps server cards and shows error-label on failure", async () => {
    gqlMock.mockRejectedValueOnce(new Error("boom"));
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);
    expect(w.status().textContent!.trim()).toBe("");
    w.button("Finance").click();
    await settle(el);
    expect(w.server().hidden).toBe(false);
    expect(el.querySelectorAll("a[data-case]")).toHaveLength(2);
    expect(w.results()).toHaveLength(0);
    expect(w.status().textContent!.trim()).toBe("Could not load case studies");
    // What is shown is every case study again, so "All" is the pressed filter.
    expect(w.button("All work").getAttribute("aria-pressed")).toBe("true");
    expect(w.button("Finance").getAttribute("aria-pressed")).toBe("false");
  });

  it("renders results and sets aria-pressed on the chosen filter", async () => {
    gqlMock.mockResolvedValueOnce({ caseStudies: [study("bank", "Bank", "Finance"), study("fund", "Fund", "Finance")] });
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);
    w.button("Finance").click();
    await settle(el);

    expect(gqlMock).toHaveBeenCalledTimes(1);
    const [query, vars, opts] = gqlMock.mock.calls[0];
    expect(query).toBe(CASE_STUDIES);
    expect(vars).toEqual({ industry: "Finance", first: 6 });
    expect(opts.signal).toBeInstanceOf(AbortSignal);

    expect(w.results().map((a) => a.getAttribute("href"))).toEqual(["/work/bank", "/work/fund"]);
    expect(w.results()[0].querySelector("h3")!.textContent).toBe("Bank");
    expect(w.server().hidden).toBe(true);
    expect(w.resultsWrap().hidden).toBe(false);
    expect(w.button("Finance").getAttribute("aria-pressed")).toBe("true");
    expect(w.button("All work").getAttribute("aria-pressed")).toBe("false");
    expect(w.button("Retail").getAttribute("aria-pressed")).toBe("false");
    expect(w.status().textContent!.trim()).toBe("");
  });

  it("announces empty-label when a filter returns no case studies", async () => {
    gqlMock.mockResolvedValueOnce({ caseStudies: [] });
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);
    expect(w.status().textContent!.trim()).toBe("");
    w.button("Retail").click();
    await settle(el);
    expect(w.status().textContent!.trim()).toBe("No case studies in this industry yet");
    expect(w.server().hidden).toBe(true);
    expect(w.results()).toHaveLength(0);
    expect(w.button("Retail").getAttribute("aria-pressed")).toBe("true");

    // Cleared again by "All", and by a filter that does find something.
    w.button("All work").click();
    await settle(el);
    expect(w.status().textContent!.trim()).toBe("");
  });

  it("passes the first attribute through as a number", async () => {
    gqlMock.mockResolvedValueOnce({ caseStudies: [] });
    const el = await mount("corp-work", { ...WORK_ATTRS, first: "12" }, SERVER_CARDS);
    work(el).button("Retail").click();
    await settle(el);
    expect(gqlMock.mock.calls[0][1]).toEqual({ industry: "Retail", first: 12 });
  });

  it("falls back to 6 when first is not a positive whole number", async () => {
    gqlMock.mockResolvedValueOnce({ caseStudies: [] });
    const el = await mount("corp-work", { ...WORK_ATTRS, first: "lots" }, SERVER_CARDS);
    work(el).button("Retail").click();
    await settle(el);
    expect(gqlMock.mock.calls[0][1]).toEqual({ industry: "Retail", first: 6 });
  });

  it("defaults first to 6", async () => {
    gqlMock.mockResolvedValueOnce({ caseStudies: [] });
    const { first: _omit, ...attrs } = WORK_ATTRS;
    const el = await mount("corp-work", attrs, SERVER_CARDS);
    work(el).button("Retail").click();
    await settle(el);
    expect(gqlMock.mock.calls[0][1]).toEqual({ industry: "Retail", first: 6 });
  });

  it("second click aborts the first; only last result rendered", async () => {
    const first = deferred<unknown>();
    const second = deferred<unknown>();
    gqlMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);

    w.button("Finance").click();
    w.button("Retail").click();
    expect(gqlMock).toHaveBeenCalledTimes(2);
    expect((gqlMock.mock.calls[0][2].signal as AbortSignal).aborted).toBe(true);
    expect((gqlMock.mock.calls[1][2].signal as AbortSignal).aborted).toBe(false);

    second.resolve({ caseStudies: [study("shop", "Shop", "Retail")] });
    await settle(el);
    first.resolve({ caseStudies: [study("bank", "Bank", "Finance")] });
    await settle(el);

    expect(w.results().map((a) => a.getAttribute("href"))).toEqual(["/work/shop"]);
    expect(w.button("Retail").getAttribute("aria-pressed")).toBe("true");
    expect(w.button("Finance").getAttribute("aria-pressed")).toBe("false");
  });

  it("a stale failure after a newer success shows no error", async () => {
    const first = deferred<unknown>();
    gqlMock.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ caseStudies: [study("shop", "Shop", "Retail")] });
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);
    w.button("Finance").click();
    w.button("Retail").click();
    await settle(el);
    first.reject(new Error("late"));
    await settle(el);
    expect(w.status().textContent!.trim()).toBe("");
    expect(w.results()).toHaveLength(1);
  });

  it("All restores server cards without a request", async () => {
    gqlMock.mockResolvedValueOnce({ caseStudies: [study("bank", "Bank", "Finance")] });
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);
    w.button("Finance").click();
    await settle(el);
    expect(w.server().hidden).toBe(true);

    w.button("All work").click();
    await settle(el);
    expect(gqlMock).toHaveBeenCalledTimes(1);
    expect(w.server().hidden).toBe(false);
    expect(w.results()).toHaveLength(0);
    expect(w.button("All work").getAttribute("aria-pressed")).toBe("true");
    expect(w.button("Finance").getAttribute("aria-pressed")).toBe("false");
  });

  it("All also abandons a request still in flight", async () => {
    const pending = deferred<unknown>();
    gqlMock.mockReturnValueOnce(pending.promise);
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);
    w.button("Finance").click();
    w.button("All work").click();
    expect((gqlMock.mock.calls[0][2].signal as AbortSignal).aborted).toBe(true);
    pending.resolve({ caseStudies: [study("bank", "Bank", "Finance")] });
    await settle(el);
    expect(gqlMock).toHaveBeenCalledTimes(1);
    expect(w.server().hidden).toBe(false);
    expect(w.results()).toHaveLength(0);
  });

  it("drops result links with an unsafe scheme", async () => {
    gqlMock.mockResolvedValueOnce({ caseStudies: [{ ...study("x", "X", "Finance"), url: " javascript:alert(1)", imageUrl: "data:text/html,x" }] });
    const el = await mount("corp-work", WORK_ATTRS, SERVER_CARDS);
    const w = work(el);
    w.button("Finance").click();
    await settle(el);
    expect(w.results()[0].hasAttribute("href")).toBe(false);
    expect(w.results()[0].querySelector("img")).toBeNull();
  });
});

describe("corp-insights", () => {
  const ROWS = `
    <h2 slot="title">Latest insights</h2>
    <a data-article slot="items" href="/insights/one">One</a>`;
  const article = (key: string, name: string) =>
    ({ key, name, url: `/insights/${key}`, summary: null, imageUrl: null, publishDate: "2026-01-02T00:00:00Z" });

  it("keeps rows on failure; replaces on success", async () => {
    gqlMock.mockRejectedValueOnce(new Error("down"));
    const failed = await mount("corp-insights", { "error-label": "Could not refresh" }, ROWS);
    await settle(failed);
    expect(gqlMock).toHaveBeenCalledTimes(1);
    expect(gqlMock.mock.calls[0][0]).toBe(ARTICLES);
    expect(gqlMock.mock.calls[0][1]).toEqual({ first: 3 });
    expect(failed.shadowRoot!.querySelector<HTMLElement>(".server")!.hidden).toBe(false);
    expect(failed.querySelectorAll("a[data-article]")).toHaveLength(1);
    expect(failed.shadowRoot!.querySelectorAll(".results a[data-article]")).toHaveLength(0);
    const status = failed.shadowRoot!.querySelector<HTMLElement>('[role="status"]')!;
    expect(status.textContent!.trim()).toBe("Could not refresh");
    // The rows are still correct, so the failure is announced but not shown.
    expect(status.classList.contains("sr-only")).toBe(true);

    document.body.innerHTML = "";
    gqlMock.mockResolvedValueOnce({ articles: [article("two", "Two"), article("three", "Three")] });
    const ok = await mount("corp-insights", { first: "2", "error-label": "Could not refresh" }, ROWS);
    await settle(ok);
    expect(gqlMock.mock.calls[1][1]).toEqual({ first: 2 });
    expect(ok.shadowRoot!.querySelector<HTMLElement>(".server")!.hidden).toBe(true);
    const rows = [...ok.shadowRoot!.querySelectorAll<HTMLAnchorElement>(".results a[data-article]")];
    expect(rows.map((a) => a.getAttribute("href"))).toEqual(["/insights/two", "/insights/three"]);
    expect(rows[0].querySelector("h3")!.textContent).toBe("Two");
    expect(rows[0].querySelector("time")!.getAttribute("datetime")).toBe("2026-01-02T00:00:00Z");
    expect(ok.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim()).toBe("");
  });

  it("keeps rows when the refresh returns nothing", async () => {
    gqlMock.mockResolvedValueOnce({ articles: [] });
    const el = await mount("corp-insights", {}, ROWS);
    await settle(el);
    expect(el.shadowRoot!.querySelector<HTMLElement>(".server")!.hidden).toBe(false);
  });

  it("refreshes once on connect", async () => {
    gqlMock.mockResolvedValue({ articles: [] });
    const el = await mount("corp-insights", {}, ROWS);
    await settle(el);
    await el.updateComplete;
    expect(gqlMock).toHaveBeenCalledTimes(1);
  });
});
