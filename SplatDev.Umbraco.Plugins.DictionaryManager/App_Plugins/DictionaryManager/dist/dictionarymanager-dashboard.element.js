import { LitElement as I, nothing as w, html as m, css as P, state as d, customElement as j } from "@umbraco-cms/backoffice/external/lit";
import { UmbElementMixin as L } from "@umbraco-cms/backoffice/element-api";
import { UMB_AUTH_CONTEXT as U } from "@umbraco-cms/backoffice/auth";
import { UMB_NOTIFICATION_CONTEXT as J } from "@umbraco-cms/backoffice/notification";
function K(e) {
  let t = null, a = null;
  const s = e.consumeContext.bind(e), n = new Promise((o) => {
    s(U, async (l) => {
      var p;
      try {
        t = await ((p = l == null ? void 0 : l.getLatestToken) == null ? void 0 : p.call(l)) ?? null;
      } catch {
        t = null;
      }
      o();
    }), setTimeout(o, 3e3);
  });
  return s(J, (o) => {
    a = o;
  }), async (o, l = {}) => {
    await n;
    const p = new Headers(l.headers);
    t && !p.has("Authorization") && p.set("Authorization", `Bearer ${t}`);
    const u = await fetch(o, { ...l, credentials: "same-origin", headers: p });
    if (!u.ok) {
      const f = u.status === 401 || u.status === 403, D = f ? "Not authorised" : "Could not load data", v = f ? `The backoffice token was ${t ? "sent but rejected" : "not available"} (${u.status}). Anything shown below may be empty because the request was refused, not because there is nothing to show.` : `The request failed with ${u.status}. Anything shown below may be incomplete.`;
      console.error(`[SplatDev] ${u.status} from ${String(o)} — ${v}`), a == null || a.peek("danger", { data: { headline: D, message: v } });
    }
    return u;
  };
}
var z = Object.defineProperty, M = Object.getOwnPropertyDescriptor, x = (e) => {
  throw TypeError(e);
}, c = (e, t, a, s) => {
  for (var n = s > 1 ? void 0 : s ? M(t, a) : t, o = e.length - 1, l; o >= 0; o--)
    (l = e[o]) && (n = (s ? l(t, a, n) : l(n)) || n);
  return s && n && z(t, a, n), n;
}, k = (e, t, a) => t.has(e) || x("Cannot " + a), g = (e, t, a) => (k(e, t, "read from private field"), a ? a.call(e) : t.get(e)), $ = (e, t, a) => t.has(e) ? x("Cannot add the same private member more than once") : t instanceof WeakSet ? t.add(e) : t.set(e, a), r = (e, t, a) => (k(e, t, "access private method"), a), y, i, _, T, b, O, E, C, S, A, N;
let h = class extends L(I) {
  constructor() {
    super(...arguments), $(this, i), this._items = [], this._languages = [], this._loading = !0, this._busy = "", this._filter = "", this._loadError = null, this._message = null, this._newKey = "", this._newParent = "", this._newTranslations = {}, this._overrideOnImport = !1, $(this, y, K(this)), this._api = "/umbraco/api/dictionarymanager";
  }
  connectedCallback() {
    super.connectedCallback(), r(this, i, b).call(this);
  }
  render() {
    const e = r(this, i, N).call(this);
    return m`
      <h1>Dictionary</h1>
      <p class="description">
        Every dictionary item on the site and its translations. Edit a value and it saves
        when you leave the field. You can also move the whole set in and out as JSON.
      </p>

      ${this._loadError ? m`<div class="splatdev-load-error" role="alert">${this._loadError}</div>` : w}
      ${this._message ? m`<div class="msg ${this._message.ok ? "ok" : ""}" role="status">${this._message.text}</div>` : w}

      <uui-box headline="Items">
        <div class="toolbar">
          <uui-input
            class="grow"
            placeholder="Filter by key or translation"
            .value=${this._filter}
            @input=${(t) => this._filter = t.target.value}
          ></uui-input>
          <uui-button
            look="secondary"
            label="Export JSON"
            ?disabled=${this._busy === "export"}
            @click=${r(this, i, S)}
            >${this._busy === "export" ? "Exporting…" : "Export JSON"}</uui-button
          >
          <input id="importFile" type="file" accept="application/json,.json" style="display:none"
            @change=${r(this, i, A)} />
          <uui-button
            look="secondary"
            label="Import JSON"
            ?disabled=${this._busy === "import"}
            @click=${() => {
      var t, a;
      return (a = (t = this.shadowRoot) == null ? void 0 : t.querySelector("#importFile")) == null ? void 0 : a.click();
    }}
            >${this._busy === "import" ? "Importing…" : "Import JSON"}</uui-button
          >
          <uui-toggle
            label="Overwrite on import"
            ?checked=${this._overrideOnImport}
            @change=${(t) => this._overrideOnImport = t.target.checked}
            >Overwrite existing on import</uui-toggle
          >
        </div>

        ${this._loading ? m`<uui-loader></uui-loader>` : e.length === 0 ? m`<p class="empty">
                ${this._items.length === 0 ? "No dictionary items yet. Add one below." : "Nothing matches that filter."}
              </p>` : m`
                <div class="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Key</th>
                        ${this._languages.map((t) => m`<th>${t}</th>`)}
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      ${e.map(
      (t) => m`
                          <tr>
                            <td class="keycell">
                              <span class=${t.parentKey ? "child" : ""}>${t.key}</span>
                            </td>
                            ${this._languages.map(
        (a) => {
          var s;
          return m`
                                <td>
                                  <uui-input
                                    .value=${((s = t.translations) == null ? void 0 : s[a]) ?? ""}
                                    ?disabled=${this._busy === `save:${t.key}:${a}`}
                                    @blur=${(n) => r(this, i, O).call(this, t, a, n.target.value)}
                                  ></uui-input>
                                </td>
                              `;
        }
      )}
                            <td>
                              <uui-button
                                compact
                                look="secondary"
                                color="danger"
                                label="Delete ${t.key}"
                                ?disabled=${this._busy === `delete:${t.key}`}
                                @click=${() => r(this, i, C).call(this, t.key)}
                                >Delete</uui-button
                              >
                            </td>
                          </tr>
                        `
    )}
                    </tbody>
                  </table>
                </div>
              `}
      </uui-box>

      <uui-box headline="Add an item">
        <div class="new-grid">
          <div>
            <span class="field-label">Key</span>
            <uui-input
              placeholder="e.g. general.close"
              .value=${this._newKey}
              @input=${(t) => this._newKey = t.target.value}
            ></uui-input>
          </div>
          <div>
            <span class="field-label">Parent key (optional)</span>
            <uui-input
              placeholder="Leave empty for a root item"
              .value=${this._newParent}
              @input=${(t) => this._newParent = t.target.value}
            ></uui-input>
          </div>
          ${this._languages.map(
      (t) => m`
              <div>
                <span class="field-label">${t}</span>
                <uui-input
                  .value=${this._newTranslations[t] ?? ""}
                  @input=${(a) => this._newTranslations = {
        ...this._newTranslations,
        [t]: a.target.value
      }}
                ></uui-input>
              </div>
            `
    )}
        </div>
        <p class="hint">
          A parent key nests this item beneath an existing one, the same as the dictionary
          tree in the Translation section.
        </p>
        <div class="toolbar" style="margin-top:14px;">
          <uui-button
            look="primary"
            color="positive"
            label="Add item"
            ?disabled=${this._busy === "create"}
            @click=${r(this, i, E)}
            >${this._busy === "create" ? "Adding…" : "Add item"}</uui-button
          >
        </div>
      </uui-box>
    `;
  }
};
y = /* @__PURE__ */ new WeakMap();
i = /* @__PURE__ */ new WeakSet();
_ = function(e) {
  return e.ok ? (this._loadError = null, !0) : (this._loadError = e.status === 401 || e.status === 403 ? "You are not authorised to manage dictionary items. The request was refused, so anything shown below may be incomplete." : `The request did not succeed — the server returned ${e.status}${e.statusText ? ` ${e.statusText}` : ""}.`, !1);
};
T = async function() {
  try {
    const e = await g(this, y).call(this, "/umbraco/management/api/v1/language?skip=0&take=100");
    return e.ok ? ((await e.json()).items ?? []).map((a) => a.isoCode ?? "").filter(Boolean) : [];
  } catch {
    return [];
  }
};
b = async function() {
  this._loading = !0;
  try {
    const e = await g(this, y).call(this, `${this._api}/GetAll`);
    if (r(this, i, _).call(this, e)) {
      this._items = await e.json();
      const t = new Set(await r(this, i, T).call(this));
      for (const a of this._items)
        for (const s of Object.keys(a.translations ?? {})) t.add(s);
      this._languages = [...t].sort();
    }
  } catch {
    this._loadError ?? (this._loadError = "The request failed. See the browser console for details.");
  } finally {
    this._loading = !1;
  }
};
O = async function(e, t, a) {
  var s;
  if ((((s = e.translations) == null ? void 0 : s[t]) ?? "") !== a) {
    this._busy = `save:${e.key}:${t}`;
    try {
      const n = {
        ...e,
        translations: { ...e.translations, [t]: a }
      }, o = await g(this, y).call(this, `${this._api}/Update`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(n)
      });
      r(this, i, _).call(this, o) && (e.translations = n.translations, this._message = { ok: !0, text: `Saved ${e.key} (${t}).` });
    } catch {
      this._message = { ok: !1, text: `Could not save ${e.key}.` };
    } finally {
      this._busy = "";
    }
  }
};
E = async function() {
  const e = this._newKey.trim();
  if (!e) {
    this._message = { ok: !1, text: "Give the item a key." };
    return;
  }
  this._busy = "create";
  try {
    const t = await g(this, y).call(this, `${this._api}/Create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: e,
        parentKey: this._newParent.trim() || null,
        value: "",
        languageCode: this._languages[0] ?? "",
        translations: this._newTranslations
      })
    });
    r(this, i, _).call(this, t) && (this._message = { ok: !0, text: `Created ${e}.` }, this._newKey = "", this._newParent = "", this._newTranslations = {}, await r(this, i, b).call(this));
  } catch {
    this._message = { ok: !1, text: "Could not create that item." };
  } finally {
    this._busy = "";
  }
};
C = async function(e) {
  this._busy = `delete:${e}`;
  try {
    const t = await g(this, y).call(this, `${this._api}/Delete?key=${encodeURIComponent(e)}`, {
      method: "DELETE"
    });
    r(this, i, _).call(this, t) && (this._message = { ok: !0, text: `Deleted ${e}.` }, await r(this, i, b).call(this));
  } catch {
    this._message = { ok: !1, text: `Could not delete ${e}.` };
  } finally {
    this._busy = "";
  }
};
S = async function() {
  this._busy = "export";
  try {
    const e = await g(this, y).call(this, `${this._api}/Export`);
    if (!r(this, i, _).call(this, e)) return;
    const t = await e.blob(), a = URL.createObjectURL(t), s = document.createElement("a");
    s.href = a, s.download = "dictionary-export.json", s.click(), URL.revokeObjectURL(a), this._message = { ok: !0, text: `Exported ${this._items.length} item(s).` };
  } catch {
    this._message = { ok: !1, text: "Could not export." };
  } finally {
    this._busy = "";
  }
};
A = async function(e) {
  var s;
  const t = e.target, a = (s = t.files) == null ? void 0 : s[0];
  if (t.value = "", !!a) {
    this._busy = "import";
    try {
      const n = await a.text();
      let o;
      try {
        o = JSON.parse(n);
      } catch {
        this._message = { ok: !1, text: `${a.name} is not valid JSON.` };
        return;
      }
      if (!Array.isArray(o) || o.length === 0) {
        this._message = { ok: !1, text: `${a.name} contains no dictionary items.` };
        return;
      }
      const l = await g(this, y).call(this, `${this._api}/Import?overrideExisting=${this._overrideOnImport}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(o)
      });
      if (!r(this, i, _).call(this, l)) return;
      const p = await l.json(), u = p.filter((f) => !f.success);
      this._message = {
        ok: u.length === 0,
        text: `Imported ${p.length - u.length} of ${p.length} item(s).` + (u.length ? ` Skipped: ${u.map((f) => f.key).join(", ")}.` : "")
      }, await r(this, i, b).call(this);
    } catch {
      this._message = { ok: !1, text: "Could not import that file." };
    } finally {
      this._busy = "";
    }
  }
};
N = function() {
  const e = this._filter.trim().toLowerCase();
  return e ? this._items.filter(
    (t) => t.key.toLowerCase().includes(e) || Object.values(t.translations ?? {}).some((a) => a.toLowerCase().includes(e))
  ) : this._items;
};
h.styles = P`
    :host { display: block; padding: var(--uui-size-layout-1, 24px); }
    h1 { font-size: 1.5rem; font-weight: 600; margin: 0 0 6px; }
    .description { color: var(--uui-color-text-alt, #6b7280); margin: 0 0 22px; max-width: 64ch; }

    uui-box { margin-bottom: 18px; }
    .toolbar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 14px; }
    .grow { flex: 1 1 220px; }
    .hint { font-size: 0.82rem; color: var(--uui-color-text-alt, #6b7280); margin: 6px 0 0; }
    .field-label {
      display: block; font-size: 0.78rem; font-weight: 700; letter-spacing: 0.04em;
      text-transform: uppercase; color: var(--uui-color-text-alt, #6b7280); margin-bottom: 6px;
    }

    .scroll { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; min-width: 560px; }
    th {
      text-align: left; font-size: 0.72rem; letter-spacing: 0.05em; text-transform: uppercase;
      color: var(--uui-color-text-alt, #6b7280); padding: 8px 10px; white-space: nowrap;
      border-bottom: 1px solid var(--uui-color-border, #e5e7eb);
    }
    td { padding: 7px 10px; border-bottom: 1px solid var(--uui-color-border, #e5e7eb); font-size: 0.9rem; vertical-align: middle; }
    tr:last-child td { border-bottom: none; }
    td.keycell { font-family: var(--uui-font-monospace, monospace); white-space: nowrap; }
    .child::before { content: "↳"; opacity: 0.45; margin-right: 6px; }
    .empty { color: var(--uui-color-text-alt, #6b7280); padding: 14px 10px; }
    uui-input { width: 100%; }

    .msg, .splatdev-load-error {
      display: block; margin: 0 0 14px; padding: 12px 14px;
      border-left: 3px solid var(--uui-color-danger, #d42054);
      background: var(--uui-color-danger-emphasis, #fdeaef);
      color: var(--uui-color-danger-contrast, #6d0f28);
      font-size: 0.9rem; border-radius: 3px;
    }
    .msg.ok {
      border-left-color: var(--uui-color-positive, #2f9e44);
      background: var(--uui-color-positive-emphasis, #e6f4ea);
      color: var(--uui-color-positive-contrast, #12492a);
    }
    .new-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
  `;
c([
  d()
], h.prototype, "_items", 2);
c([
  d()
], h.prototype, "_languages", 2);
c([
  d()
], h.prototype, "_loading", 2);
c([
  d()
], h.prototype, "_busy", 2);
c([
  d()
], h.prototype, "_filter", 2);
c([
  d()
], h.prototype, "_loadError", 2);
c([
  d()
], h.prototype, "_message", 2);
c([
  d()
], h.prototype, "_newKey", 2);
c([
  d()
], h.prototype, "_newParent", 2);
c([
  d()
], h.prototype, "_newTranslations", 2);
c([
  d()
], h.prototype, "_overrideOnImport", 2);
h = c([
  j("dictionarymanager-dashboard")
], h);
const G = h;
export {
  h as DictionaryManagerDashboardElement,
  G as default
};
