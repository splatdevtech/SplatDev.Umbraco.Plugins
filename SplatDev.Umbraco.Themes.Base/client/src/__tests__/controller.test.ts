import { afterEach, describe, expect, it, vi } from "vitest";
import { LitElement } from "lit";
import { GqlController } from "../gql/controller";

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
