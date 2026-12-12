import { LitElement, html, css, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";

// Neutral, self-drawn glyphs. Deliberately not the Apple or Google marks.
const phone = html`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
  <rect x="7" y="2.5" width="10" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <circle cx="12" cy="18.5" r="1" fill="currentColor"/></svg>`;
const play = html`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
  <path d="M7 4.5v15l12-7.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;

@customElement("sd-store-badges")
export class SdStoreBadges extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { display: block; }
      .row { display: flex; flex-wrap: wrap; gap: var(--sd-space-3, 0.75rem); }
      a {
        display: inline-flex; align-items: center; gap: var(--sd-space-2, 0.5rem);
        padding: var(--sd-space-2, 0.5rem) var(--sd-space-4, 1rem);
        background: var(--sd-color-ink, #1a1a1a); color: var(--sd-color-surface, #ffffff);
        border: 1px solid color-mix(in srgb, var(--sd-color-surface, #ffffff) 30%, var(--sd-color-ink, #1a1a1a));
        border-radius: var(--sd-radius, 0.5rem);
        font-family: var(--sd-font-body, inherit); font-weight: 600; text-decoration: none;
      }
      a:hover { background: color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 85%, var(--sd-color-primary, #2563eb)); }
      a:focus-visible { outline: 2px solid var(--sd-color-accent, #2563eb); outline-offset: 2px; }
    `,
  ];

  @property({ type: String, attribute: "ios-href" }) iosHref = "";
  @property({ type: String, attribute: "android-href" }) androidHref = "";
  @property({ type: String, attribute: "ios-label" }) iosLabel = "Download on the App Store";
  @property({ type: String, attribute: "android-label" }) androidLabel = "Get it on Google Play";

  private badge(href: string, label: string, glyph: unknown, part: string) {
    const h = (href ?? "").trim();
    // Browsers ignore control chars and whitespace inside a scheme, so test with them removed.
    const unsafe = /^(javascript|data|vbscript):/i.test(h.replace(/[\u0000-\u0020]/g, ""));
    return h && !unsafe ? html`<a part=${part} href=${h} rel="noopener">${glyph}<span>${label}</span></a>` : nothing;
  }

  render() {
    const ios = this.badge(this.iosHref, this.iosLabel, phone, "ios");
    const android = this.badge(this.androidHref, this.androidLabel, play, "android");
    if (ios === nothing && android === nothing) return nothing;
    return html`<div class="row">${ios}${android}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-store-badges": SdStoreBadges }
}
