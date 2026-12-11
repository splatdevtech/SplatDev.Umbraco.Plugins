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
