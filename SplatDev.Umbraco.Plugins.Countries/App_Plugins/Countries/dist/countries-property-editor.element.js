import { LitElement as k, html as d, nothing as x, css as A, property as _, state as f, customElement as O } from "@umbraco-cms/backoffice/external/lit";
import { UmbElementMixin as P } from "@umbraco-cms/backoffice/element-api";
import { UmbChangeEvent as S } from "@umbraco-cms/backoffice/event";
import { UMB_AUTH_CONTEXT as B } from "@umbraco-cms/backoffice/auth";
import { UMB_NOTIFICATION_CONTEXT as M } from "@umbraco-cms/backoffice/notification";
function N(e) {
  let t = null, a = null;
  const l = e.consumeContext.bind(e), n = new Promise((s) => {
    l(B, async (r) => {
      var h;
      try {
        t = await ((h = r == null ? void 0 : r.getLatestToken) == null ? void 0 : h.call(r)) ?? null;
      } catch {
        t = null;
      }
      s();
    }), setTimeout(s, 3e3);
  });
  return l(M, (s) => {
    a = s;
  }), async (s, r = {}) => {
    await n;
    const h = new Headers(r.headers);
    t && !h.has("Authorization") && h.set("Authorization", `Bearer ${t}`);
    const u = await fetch(s, { ...r, credentials: "same-origin", headers: h });
    if (!u.ok) {
      const y = u.status === 401 || u.status === 403, T = y ? "Not authorised" : "Could not load data", g = y ? `The backoffice token was ${t ? "sent but rejected" : "not available"} (${u.status}). Anything shown below may be empty because the request was refused, not because there is nothing to show.` : `The request failed with ${u.status}. Anything shown below may be incomplete.`;
      console.error(`[SplatDev] ${u.status} from ${String(s)} — ${g}`), a == null || a.peek("danger", { data: { headline: T, message: g } });
    }
    return u;
  };
}
var U = Object.defineProperty, z = Object.getOwnPropertyDescriptor, C = (e) => {
  throw TypeError(e);
}, i = (e, t, a, l) => {
  for (var n = l > 1 ? void 0 : l ? z(t, a) : t, s = e.length - 1, r; s >= 0; s--)
    (r = e[s]) && (n = (l ? r(t, a, n) : r(n)) || n);
  return l && n && U(t, a, n), n;
}, b = (e, t, a) => t.has(e) || C("Cannot " + a), I = (e, t, a) => (b(e, t, "read from private field"), a ? a.call(e) : t.get(e)), w = (e, t, a) => t.has(e) ? C("Cannot add the same private member more than once") : t instanceof WeakSet ? t.add(e) : t.set(e, a), p = (e, t, a) => (b(e, t, "access private method"), a), v, c, E, m, $;
let o = class extends P(k) {
  constructor() {
    super(...arguments), w(this, c), this.value = "", this.readonly = !1, w(this, v, N(this)), this._countries = [], this._loaded = !1, this._failed = !1, this._store = "alpha2";
  }
  set config(e) {
    if (!e) return;
    const t = e.getValueByAlias("storeValue");
    (t === "alpha3" || t === "name" || t === "numeric" || t === "alpha2") && (this._store = t);
  }
  connectedCallback() {
    super.connectedCallback(), p(this, c, E).call(this);
  }
  render() {
    return this._loaded ? this._failed || this._countries.length === 0 ? d`
        <div class="warn">
          The country list is empty. It is filled by this plugin's migration on start-up —
          if it stayed empty, check the log for the countries migration.
        </div>
        ${this.value ? d`<p class="hint">Currently holding <code>${this.value}</code>.</p>` : x}
      ` : d`
      <uui-select
        label="Country"
        ?disabled=${this.readonly}
        .value=${this.value ?? ""}
        @change=${p(this, c, $)}
        .options=${[
      { name: "— none —", value: "", selected: !this.value },
      ...this._countries.map((e) => ({
        name: e.name,
        value: p(this, c, m).call(this, e),
        selected: p(this, c, m).call(this, e) === this.value
      }))
    ]}
      ></uui-select>
      <p class="hint">
        Stores the ${this._store === "name" ? "country name" : this._store === "numeric" ? "numeric code" : `${this._store === "alpha3" ? "three" : "two"}-letter code`}.
      </p>
    ` : d`<uui-loader></uui-loader>`;
  }
};
v = /* @__PURE__ */ new WeakMap();
c = /* @__PURE__ */ new WeakSet();
E = async function() {
  try {
    const e = await I(this, v).call(this, "/umbraco/api/countries/GetCountries");
    e.ok ? this._countries = await e.json() : this._failed = !0;
  } catch {
    this._failed = !0;
  } finally {
    this._loaded = !0;
  }
};
m = function(e) {
  switch (this._store) {
    case "alpha3":
      return e.alpha3Code;
    case "name":
      return e.name;
    case "numeric":
      return String(e.numCode);
    default:
      return e.alpha2Code;
  }
};
$ = function(e) {
  const t = e.target.value;
  t !== this.value && (this.value = t, this.dispatchEvent(new S()));
};
o.styles = A`
    :host { display: block; }
    uui-select { width: 100%; max-width: 420px; }
    .hint { margin: 6px 0 0; font-size: 0.83rem; color: var(--uui-color-text-alt, #6b7280); }
    .warn {
      margin: 6px 0 0; padding: 8px 10px; border-radius: 3px; font-size: 0.85rem;
      border-left: 3px solid var(--uui-color-warning, #d8a012);
      background: var(--uui-color-warning-emphasis, #fdf6e3);
    }
    code {
      font-family: var(--uui-font-monospace, monospace);
      background: var(--uui-color-surface-alt, #f3f4f6); padding: 1px 5px; border-radius: 3px;
    }
  `;
i([
  _({ type: String })
], o.prototype, "value", 2);
i([
  _({ type: Boolean })
], o.prototype, "readonly", 2);
i([
  f()
], o.prototype, "_countries", 2);
i([
  f()
], o.prototype, "_loaded", 2);
i([
  f()
], o.prototype, "_failed", 2);
i([
  f()
], o.prototype, "_store", 2);
i([
  _({ attribute: !1 })
], o.prototype, "config", 1);
o = i([
  O("countries-property-editor")
], o);
const H = o;
export {
  o as CountriesPropertyEditorElement,
  H as default
};
