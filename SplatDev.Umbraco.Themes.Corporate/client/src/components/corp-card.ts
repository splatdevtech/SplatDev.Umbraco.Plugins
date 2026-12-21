import { LitElement, html, css } from "lit";
import { property } from "lit/decorators.js";
import { sdBaseStyles } from "@splatdev/themes-core";
import { define, safeUrl } from "../define";

/**
 * Rounded service card: a large index ("01"), a title, a body and an optional link. With
 * `href` the title becomes a link whose hit area covers the whole card.
 */
export class CorpCard extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { display: block; height: 100%; }
      .card {
        position: relative; height: 100%;
        display: flex; flex-direction: column; gap: var(--sd-space-3, 0.75rem);
        padding: var(--sd-space-6, 2rem);
        background: var(--sd-color-surface, #ffffff);
        color: var(--sd-color-ink, #0a0a0a);
        border: 1px solid color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 10%, transparent);
        border-radius: var(--sd-radius, 20px);
        transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
      }
      .card:hover {
        border-color: var(--sd-color-primary, #8056D1);
        box-shadow: 0 16px 40px color-mix(in srgb, var(--sd-color-primary, #8056D1) 16%, transparent);
      }
      .index {
        font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: 2.5rem; font-weight: 700; line-height: 1;
        color: var(--sd-color-primary, #8056D1);
      }
      ::slotted([slot="title"]) {
        margin: 0; font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: 1.375rem; line-height: 1.25; color: inherit;
      }
      .title a { color: inherit; text-decoration: none; }
      .title a::after { content: ""; position: absolute; inset: 0; border-radius: inherit; }
      .title a:focus-visible { outline: none; }
      .card:focus-within { outline: 2px solid var(--sd-color-accent, #9d7be0); outline-offset: 3px; }
      .body { color: var(--sd-color-muted, #555555); flex: 1; }
      ::slotted(:not([slot])) { margin: 0; }
      .link { position: relative; z-index: 1; }
      ::slotted([slot="link"]) { color: var(--sd-color-primary, #8056D1); font-weight: 600; }
    `,
  ];

  @property({ type: String }) href?: string;

  render() {
    const href = safeUrl(this.href);
    const title = html`<slot name="title"></slot>`;
    return html`
      <div class="card" part="card">
        <div class="index" part="index"><slot name="index"></slot></div>
        <div class="title">${href ? html`<a href=${href}>${title}</a>` : title}</div>
        <div class="body"><slot></slot></div>
        <div class="link"><slot name="link"></slot></div>
      </div>
    `;
  }
}
define("corp-card", CorpCard);

declare global {
  interface HTMLElementTagNameMap { "corp-card": CorpCard }
}
