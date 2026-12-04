import { LitElement as d, html as r, css as m, property as h, customElement as v } from "@umbraco-cms/backoffice/external/lit";
import { UmbElementMixin as f } from "@umbraco-cms/backoffice/element-api";
var b = Object.defineProperty, g = Object.getOwnPropertyDescriptor, u = (e, a, s, l) => {
  for (var t = l > 1 ? void 0 : l ? g(a, s) : a, i = e.length - 1, n; i >= 0; i--)
    (n = e[i]) && (t = (l ? n(a, s, t) : n(t)) || t);
  return l && t && b(a, s, t), t;
};
const c = ["facebook", "twitter", "youtube", "rss", "instagram", "linkedin"], p = [
  { Name: "Circle", Folder: "circle", Bg: "#fff", Thumbnail: "/App_Plugins/SocialMediaChannels/themes/circle-social.jpg", Theme: { Id: "Circle", Description: "Circle Icons Set by IC Design", CreateDate: "2012-01-02", CreatedBy: "IC Design", Reference: "", ShowLabels: !0, Channels: c.map((e) => ({ Id: e, Name: e[0].toUpperCase() + e.slice(1), Image: `${e}.png`, Url: "" })) } },
  { Name: "Flat", Folder: "flat", Bg: "#fff", Thumbnail: "/App_Plugins/SocialMediaChannels/themes/flat.jpg", Theme: { Id: "Flat", Description: "A simple flat social icon set", CreateDate: "2012-01-02", CreatedBy: "SplatDev", Reference: "", ShowLabels: !0, Channels: c.map((e) => ({ Id: e, Name: e[0].toUpperCase() + e.slice(1), Image: `${e}.png`, Url: "" })) } }
];
let o = class extends f(d) {
  constructor() {
    super(...arguments), this.value = null, this.readonly = !1;
  }
  emit(e) {
    this.value = e, this.dispatchEvent(new CustomEvent("change", { bubbles: !0, composed: !0 }));
  }
  select(e) {
    const a = p.find((s) => s.Name === e);
    this.emit(a ? structuredClone(a) : null);
  }
  updateTheme(e) {
    if (!this.value) return;
    const a = structuredClone(this.value);
    a.Theme = e(a.Theme), this.emit(a);
  }
  render() {
    const e = this.value;
    return r`<div class="editor">
      <uui-select label="Choose theme" .value=${(e == null ? void 0 : e.Name) ?? ""} ?disabled=${this.readonly}
        @change=${(a) => this.select(a.target.value)}>
        <uui-option value="">Default</uui-option>
        ${p.map((a) => r`<uui-option value=${a.Name}>${a.Name}</uui-option>`)}
      </uui-select>
      ${e ? r`
        <uui-checkbox label="Show labels" .checked=${e.Theme.ShowLabels} ?disabled=${this.readonly}
          @change=${(a) => this.updateTheme((s) => ({ ...s, ShowLabels: a.target.checked }))}>Show labels</uui-checkbox>
        <div class="details"><strong>${e.Theme.Id}</strong> — ${e.Theme.Description}</div>
        <div class="swatches" aria-label="Background colour">
          ${["#fff", "#f2f2f2", "#000"].map((a) => r`<button class="swatch" title=${a} style="background:${a}" ?disabled=${this.readonly}
            @click=${() => this.emit({ ...e, Bg: a })}></button>`)}
        </div>
        <div class="channels">
          ${e.Theme.Channels.map((a, s) => r`<div class="channel">
            <span>${a.Name}</span>
            <uui-input label=${`${a.Name} profile URL`} .value=${a.Url} ?disabled=${this.readonly}
              @input=${(l) => this.updateTheme((t) => ({ ...t, Channels: t.Channels.map((i, n) => n === s ? { ...i, Url: l.target.value } : i) }))}></uui-input>
          </div>`)}
        </div>` : r`<p class="details">Select a theme to configure social profile links.</p>`}
    </div>`;
  }
};
o.styles = m`
    :host { display: block; }
    .editor { display: grid; gap: var(--uui-size-space-4); }
    .channels { display: grid; gap: var(--uui-size-space-2); }
    .channel { display: flex; align-items: center; gap: var(--uui-size-space-2); }
    .channel uui-input { flex: 1; }
    .details { color: var(--uui-color-text-alt); font-size: var(--uui-type-small-size); }
    .swatches { display: flex; gap: var(--uui-size-space-2); }
    .swatch { width: 2rem; height: 2rem; border: 1px solid var(--uui-color-border); border-radius: 50%; cursor: pointer; }
  `;
u([
  h({ attribute: !1 })
], o.prototype, "value", 2);
u([
  h({ type: Boolean })
], o.prototype, "readonly", 2);
o = u([
  v("splatdev-social-media-channels-property-editor")
], o);
export {
  o as SocialMediaChannelsPropertyEditor
};
