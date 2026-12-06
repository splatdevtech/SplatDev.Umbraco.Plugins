var N = (r) => {
  throw TypeError(r);
};
var v = (r, t, e) => t.has(r) || N("Cannot " + e);
var y = (r, t, e) => (v(r, t, "read from private field"), e ? e.call(r) : t.get(r)), g = (r, t, e) => t.has(r) ? N("Cannot add the same private member more than once") : t instanceof WeakSet ? t.add(r) : t.set(r, e), S = (r, t, e, i) => (v(r, t, "write to private field"), i ? i.call(r, e) : t.set(r, e), e), f = (r, t, e) => (v(r, t, "access private method"), e);
import { css as B, LitElement as $, html as _, state as O } from "@umbraco-cms/backoffice/external/lit";
import { UmbElementMixin as z } from "@umbraco-cms/backoffice/element-api";
import { UMB_AUTH_CONTEXT as j } from "@umbraco-cms/backoffice/auth";
import { UMB_NOTIFICATION_CONTEXT as I } from "@umbraco-cms/backoffice/notification";
const M = "/_content/PdfCurator.Web/pdfc.js", U = `
:host {
  display: block;
  padding: var(--uui-size-layout-1, 24px);
}
uui-box {
  margin-bottom: var(--uui-size-space-5, 16px);
}
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--uui-size-space-10, 48px);
  text-align: center;
  color: var(--uui-color-text-alt, #6b7280);
}
.loading-state uui-loader-circle {
  margin-bottom: var(--uui-size-space-4, 12px);
}
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--uui-size-space-10, 48px);
  text-align: center;
}
.error-state p {
  color: var(--uui-color-danger, #ef4444);
  margin: var(--uui-size-space-3, 8px) 0 0;
}
`, C = "/umbraco/pdfcurator/api/v1";
function D(r, t = (...e) => fetch(...e)) {
  let e = null, i = null;
  const a = r.consumeContext.bind(r), c = new Promise((s) => {
    a(j, async (n) => {
      var u;
      try {
        e = await ((u = n == null ? void 0 : n.getLatestToken) == null ? void 0 : u.call(n)) ?? null;
      } catch {
        e = null;
      }
      s();
    }), setTimeout(s, 3e3);
  });
  return a(I, (s) => {
    i = s;
  }), async (s, n = {}) => {
    await c;
    const u = new Headers(n.headers);
    e && !u.has("Authorization") && u.set("Authorization", `Bearer ${e}`);
    const o = await t(s, { ...n, credentials: "same-origin", headers: u });
    if (!o.ok) {
      const h = o.status === 401 || o.status === 403, d = h ? "Not authorised" : "Could not load data", l = h ? `The backoffice token was ${e ? "sent but rejected" : "not available"} (${o.status}). Anything shown below may be empty because the request was refused, not because there is nothing to show.` : `The request failed with ${o.status}. Anything shown below may be incomplete.`;
      console.error(`[SplatDev] ${o.status} from ${String(s)} — ${l}`), i == null || i.peek("danger", { data: { headline: d, message: l } });
    }
    return o;
  };
}
function R(r) {
  var t, e, b, P, L, s;
  return s = class extends EventTarget {
    constructor(o) {
      super();
      g(this, e);
      g(this, t);
      this.CONNECTING = 0, this.OPEN = 1, this.CLOSED = 2, this.withCredentials = !0, this.readyState = 0, this.onopen = null, this.onmessage = null, this.onerror = null, S(this, t, new AbortController()), this.url = o.toString(), f(this, e, P).call(this);
    }
    close() {
      this.readyState = 2, y(this, t).abort();
    }
  }, t = new WeakMap(), e = new WeakSet(), b = function(o) {
    var h, d, l;
    this.dispatchEvent(o), o.type === "open" ? (h = this.onopen) == null || h.call(this, o) : o.type === "error" ? (d = this.onerror) == null || d.call(this, o) : o.type === "message" && ((l = this.onmessage) == null || l.call(this, o));
  }, P = async function() {
    try {
      const o = await r(this.url, {
        headers: { Accept: "text/event-stream" },
        signal: y(this, t).signal
      });
      if (!o.ok || !o.body) throw new Error(`HTTP ${o.status}`);
      this.readyState = 1, f(this, e, b).call(this, new Event("open"));
      const h = o.body.pipeThrough(new TextDecoderStream()).getReader();
      let d = "";
      for (; ; ) {
        const { value: l, done: p } = await h.read();
        if (p) break;
        d += l.replace(/\r\n?/g, `
`);
        let m;
        for (; (m = d.indexOf(`

`)) >= 0; )
          f(this, e, L).call(this, d.slice(0, m)), d = d.slice(m + 2);
      }
      throw new Error("stream ended");
    } catch {
      if (this.readyState === 2) return;
      this.readyState = 2, f(this, e, b).call(this, new Event("error"));
    }
  }, L = function(o) {
    let h = "message";
    const d = [];
    for (const l of o.split(`
`)) {
      if (!l || l.startsWith(":")) continue;
      const p = l.indexOf(":"), m = p < 0 ? l : l.slice(0, p), x = p < 0 ? "" : l.slice(p + 1).replace(/^ /, "");
      m === "event" ? h = x : m === "data" && d.push(x);
    }
    d.length && f(this, e, b).call(this, new MessageEvent(h, { data: d.join(`
`), origin: location.origin }));
  }, s.CONNECTING = 0, s.OPEN = 1, s.CLOSED = 2, s;
}
var F = Object.defineProperty, A = (r, t, e, i) => {
  for (var a = void 0, c = r.length - 1, s; c >= 0; c--)
    (s = r[c]) && (a = s(t, e, a) || a);
  return a && F(t, e, a), a;
};
const W = B([U]);
var E, k;
const T = class T extends z($) {
  constructor() {
    super(...arguments);
    g(this, E);
    this._bundleLoaded = !1, this._loadError = null, this._reportedMissing = !1;
  }
  connectedCallback() {
    super.connectedCallback(), f(this, E, k).call(this), this._loadPdfcBundle();
  }
  async _loadPdfcBundle() {
    if (customElements.get(this.componentTag)) {
      this._bundleLoaded = !0;
      return;
    }
    try {
      await import(M), this._bundleLoaded = !0;
    } catch (e) {
      this._loadError = e instanceof Error ? e.message : "Failed to load PdfCurator components";
    }
  }
  render() {
    return this._loadError ? _`
        <uui-box headline="${this.headline}">
          <div class="error-state">
            <uui-icon
              name="icon-alert"
              style="font-size:3rem;color:var(--uui-color-danger)"
            ></uui-icon>
            <p>
              Failed to load PdfCurator components. Please rebuild the
              project and ensure PdfCurator.Web is installed.
            </p>
          </div>
        </uui-box>
      ` : this._bundleLoaded ? _`
      <uui-box headline="${this.headline}">
        <div id="host"></div>
      </uui-box>
    ` : _`
        <uui-box headline="${this.headline}">
          <div class="loading-state">
            <uui-loader-circle></uui-loader-circle>
            <p>Loading PdfCurator components…</p>
          </div>
        </uui-box>
      `;
  }
  updated(e) {
    var c, s;
    if (super.updated(e), !this._bundleLoaded || this._loadError) return;
    const i = (c = this.shadowRoot) == null ? void 0 : c.querySelector("#host");
    if (!i) return;
    if (!customElements.get(this.componentTag)) {
      this._reportedMissing || (this._reportedMissing = !0, this._loadError = `The PdfCurator bundle loaded but did not define <${this.componentTag}>.`);
      return;
    }
    if (((s = i.firstElementChild) == null ? void 0 : s.tagName.toLowerCase()) === this.componentTag) return;
    const a = document.createElement(this.componentTag);
    a.apiBase = C, i.replaceChildren(a);
  }
};
E = new WeakSet(), /**
 * Routes the PdfCurator components' own fetches through an authorised one.
 *
 * The components ship in PdfCurator.Web's bundle and call plain fetch, which on Umbraco
 * 17 carries no Authorization header - the cookie alone is not enough, so every call to a
 * BackOfficeAccess endpoint would answer 401. The bundle cannot be changed from here, so
 * requests to this plugin's API prefix are delegated to createAuthFetch instead. Anything
 * else is left exactly as it was.
 */
k = function() {
  const e = window;
  if (e.__pdfcAuthBridge) return;
  e.__pdfcAuthBridge = !0;
  const i = window.fetch.bind(window), a = D(this, i);
  window.fetch = (n, u) => (typeof n == "string" ? n : n instanceof URL ? n.toString() : n.url).startsWith(C) ? a(n, u) : i(n, u);
  const c = window.EventSource, s = R(a);
  window.EventSource = function(n, u) {
    return n.toString().startsWith(C) ? new s(n) : new c(n, u);
  }, Object.assign(window.EventSource, { CONNECTING: 0, OPEN: 1, CLOSED: 2 });
}, T.styles = W;
let w = T;
A([
  O()
], w.prototype, "_bundleLoaded");
A([
  O()
], w.prototype, "_loadError");
export {
  w as P
};
//# sourceMappingURL=pdfc-section-wrapper-DlgooSWZ.js.map
