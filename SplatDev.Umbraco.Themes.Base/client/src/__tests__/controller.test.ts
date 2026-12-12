import { afterEach, describe, expect, it, vi } from "vitest";
import { LitElement } from "lit";
import { GqlController } from "../gql/controller";
import { clearGqlCache, gql } from "../gql/client";
class Host extends LitElement {
  ctl!: GqlController<string>;
  createRenderRoot() { return this; } // light DOM, like the kits
}
customElements.define("sd-test-host", Host);

function mount(run: ConstructorParameters<typeof GqlController<string>>[1]) {
  const host = document.createElement("sd-test-host") as Host;
  host.innerHTML = "<p>server rendered</p>";
  host.ctl = new GqlController<string>(host, run);
  document.body.append(host);
  return host;
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("GqlController", () => {
  afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });

  it("reaches done with the value on success", async () => {
    const host = mount(async () => "hello");
    expect(host.ctl.status).toBe("loading");
    await settle();
    expect(host.ctl.status).toBe("done");
    expect(host.ctl.value).toBe("hello");
  });

  it("on failure sets error, leaves server-rendered children alone and warns once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const host = mount(async () => { throw new Error("boom"); });
    const before = host.children.length;
    const text = host.textContent;
    await settle();
    expect(host.ctl.status).toBe("error");
    expect(host.ctl.error).toBeInstanceOf(Error);
    expect(host.children.length).toBe(before);
    expect(host.textContent).toBe(text);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("aborts the run on disconnect and stays quiet", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let signal!: AbortSignal;
    const host = mount((_c, s) => {
      signal = s;
      return new Promise((_res, rej) => s.addEventListener("abort", () => rej(new DOMException("a", "AbortError"))));
    });
    host.remove();
    await settle();
    expect(signal.aborted).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("GqlController abort safety", () => {
  afterEach(() => { document.body.innerHTML = ""; clearGqlCache(); vi.restoreAllMocks(); });

  function gate() {
    let release!: () => void;
    const g = new Promise<void>((r) => (release = r));
    const fetchImpl = vi.fn(async (_u: unknown, init?: RequestInit) => {
      await new Promise<void>((res, rej) => {
        g.then(res);
        init?.signal?.addEventListener("abort", () => rej(new DOMException("a", "AbortError")));
      });
      return new Response(JSON.stringify({ data: { v: "x" } }), { status: 200 });
    }) as unknown as typeof fetch;
    return { fetchImpl, release };
  }
  const cfg = { endpoint: "/graphql", culture: "en" };

  it("refresh() during loading reaches done", async () => {
    const { fetchImpl, release } = gate();
    const host = mount((c, signal) => gql<{ v: string }>("q", undefined, { config: c, signal, fetchImpl }).then((d) => d.v));
    await settle();
    const second = host.ctl.refresh();
    release();
    await second;
    await settle();
    expect(host.ctl.status).toBe("done");
    expect(host.ctl.value).toBe("x");
  });

  it("a DOM move (disconnect then connect) ends done", async () => {
    const { fetchImpl, release } = gate();
    const host = mount((c, signal) => gql<{ v: string }>("q", undefined, { config: c, signal, fetchImpl }).then((d) => d.v));
    const parent = document.createElement("div");
    document.body.append(parent);
    parent.append(host); // move
    release();
    await settle(); await settle();
    expect(host.ctl.status).toBe("done");
  });

  it("removing one of two components sharing a query leaves the other done", async () => {
    const { fetchImpl, release } = gate();
    const run = (c: typeof cfg, signal: AbortSignal) => gql<{ v: string }>("q", undefined, { config: c, signal, fetchImpl }).then((d) => d.v);
    const a = mount(run); const b = mount(run);
    a.remove();
    release();
    await settle(); await settle();
    expect(b.ctl.status).toBe("done");
  });
});
