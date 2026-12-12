import { beforeEach, describe, expect, it, vi } from "vitest";
import { GqlError, clearGqlCache, gql, readConfig } from "../gql/client";

const cfg = { endpoint: "/graphql", culture: "pt-BR" };
const ok = (data: unknown) =>
  vi.fn(async () => new Response(JSON.stringify({ data }), { status: 200 }));

describe("gql client", () => {
  beforeEach(() => clearGqlCache());

  it("posts JSON with the culture variable", async () => {
    const fetchImpl = ok({ courses: [] });
    await gql("{ courses { name } }", undefined, { config: cfg, fetchImpl });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/graphql");
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body as string);
    expect(body.query).toBe("{ courses { name } }");
    expect(body.variables.culture).toBe("pt-BR");
  });

  it("keeps a culture the caller set", async () => {
    const fetchImpl = ok({});
    await gql("q", { culture: "en-US" }, { config: cfg, fetchImpl });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string).variables.culture).toBe("en-US");
  });

  it("throws GqlError carrying the first error's extensions.code", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ errors: [{ message: "x", extensions: { code: "UNKNOWN_CULTURE" } }] }), { status: 200 }));
    const err = await gql("q", undefined, { config: cfg, fetchImpl }).catch((e) => e as GqlError);
    expect(err).toBeInstanceOf(GqlError);
    expect(err.code).toBe("UNKNOWN_CULTURE");
  });

  it("throws GqlError with status on non-2xx", async () => {
    const fetchImpl = vi.fn(async () => new Response("nope", { status: 404 }));
    const err = await gql("q", undefined, { config: cfg, fetchImpl }).catch((e) => e as GqlError);
    expect(err).toBeInstanceOf(GqlError);
    expect(err.status).toBe(404);
  });

  it("caches identical query+variables+culture", async () => {
    const fetchImpl = ok({ a: 1 });
    await gql("q", { first: 1 }, { config: cfg, fetchImpl });
    await gql("q", { first: 1 }, { config: cfg, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not cache across cultures", async () => {
    const fetchImpl = ok({ a: 1 });
    await gql("q", undefined, { config: cfg, fetchImpl });
    await gql("q", undefined, { config: { ...cfg, culture: "en-US" }, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("does not cache errors", async () => {
    const fetchImpl = vi.fn(async () => new Response("x", { status: 500 }));
    await gql("q", undefined, { config: cfg, fetchImpl }).catch(() => {});
    await gql("q", undefined, { config: cfg, fetchImpl }).catch(() => {});
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("readConfig reads data attributes verbatim", () => {
    document.documentElement.setAttribute("data-sd-culture", "pt-BR");
    document.documentElement.setAttribute("data-sd-graphql", "/api/gql");
    expect(readConfig()).toEqual({ endpoint: "/api/gql", culture: "pt-BR" });
  });

  it("readConfig defaults to /graphql and the lang attribute", () => {
    const el = document.createElement("html");
    el.setAttribute("lang", "en-GB");
    expect(readConfig(el)).toEqual({ endpoint: "/graphql", culture: "en-GB" });
    expect(readConfig(document.createElement("html"))).toEqual({ endpoint: "/graphql", culture: "" });
  });
});

describe("gql abort safety", () => {
  beforeEach(() => clearGqlCache());
  const deferred = () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const fetchImpl = vi.fn(async (_u: unknown, init?: RequestInit) => {
      await new Promise<void>((res, rej) => {
        gate.then(res);
        init?.signal?.addEventListener("abort", () => rej(new DOMException("a", "AbortError")));
      });
      return new Response(JSON.stringify({ data: { ok: 1 } }), { status: 200 });
    });
    return { fetchImpl: fetchImpl as unknown as typeof fetch, release, spy: fetchImpl };
  };

  it("one aborting caller does not reject another sharing the query", async () => {
    const { fetchImpl, release, spy } = deferred();
    const a = new AbortController();
    const p1 = gql("q", undefined, { config: cfg, fetchImpl, signal: a.signal });
    const p2 = gql("q", undefined, { config: cfg, fetchImpl });
    a.abort();
    await expect(p1).rejects.toMatchObject({ name: "AbortError" });
    release();
    await expect(p2).resolves.toEqual({ ok: 1 });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("an already-aborted signal rejects immediately", async () => {
    const a = new AbortController();
    a.abort();
    await expect(gql("q", undefined, { config: cfg, fetchImpl: ok({}), signal: a.signal })).rejects.toMatchObject({ name: "AbortError" });
  });

  it("an already-aborted caller joining an in-flight query rejects while the first still resolves", async () => {
    const { fetchImpl, release, spy } = deferred();
    const p1 = gql("q", undefined, { config: cfg, fetchImpl });
    const a = new AbortController();
    a.abort();
    const p2 = gql("q", undefined, { config: cfg, fetchImpl, signal: a.signal });
    // Rejects before the shared fetch settles, not after.
    let settled = false;
    p2.catch(() => (settled = true));
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(true);
    await expect(p2).rejects.toMatchObject({ name: "AbortError" });
    release();
    await expect(p1).resolves.toEqual({ ok: 1 });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("a caller joining an in-flight query rejects when its own signal aborts later", async () => {
    const { fetchImpl, release, spy } = deferred();
    const p1 = gql("q", undefined, { config: cfg, fetchImpl });
    const a = new AbortController();
    const p2 = gql("q", undefined, { config: cfg, fetchImpl, signal: a.signal });
    a.abort();
    await expect(p2).rejects.toMatchObject({ name: "AbortError" });
    release();
    await expect(p1).resolves.toEqual({ ok: 1 });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("wraps a non-JSON 200 body in GqlError", async () => {
    const fetchImpl = vi.fn(async () => new Response("<html>proxy</html>", { status: 200 }));
    const err = await gql("q", undefined, { config: cfg, fetchImpl }).catch((e) => e);
    expect(err).toBeInstanceOf(GqlError);
    expect(err.status).toBe(200);
  });
});
