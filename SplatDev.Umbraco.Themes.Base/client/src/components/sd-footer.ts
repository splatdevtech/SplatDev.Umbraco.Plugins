import { LitElement, html, css } from "lit";
import { customElement } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";

@customElement("sd-footer")
export class SdFooter extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host {
        background: color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 4%, var(--sd-color-surface, #ffffff));
        border-top: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 25%, transparent);
        padding: var(--sd-space-8, 4rem) var(--sd-space-6, 2rem) var(--sd-space-5, 1.5rem);
      }
      .grid {
        max-width: 1200px; margin: 0 auto; display: grid;
        grid-template-columns: 1.2fr 1fr 1fr; gap: var(--sd-space-7, 3rem);
      }
      .brand { display: flex; flex-direction: column; gap: var(--sd-space-4, 1rem); }
      .social { display: flex; gap: var(--sd-space-3, 0.75rem); }
      ::slotted(a) { color: var(--sd-color-ink, #1a1a1a); text-decoration: none; }
      ::slotted(a:hover) { color: var(--sd-color-primary, #2563eb); }
      .nav { display: flex; flex-direction: column; gap: var(--sd-space-3, 0.75rem); }
      .bottom {
        max-width: 1200px; margin: var(--sd-space-6, 2rem) auto 0;
        padding-top: var(--sd-space-4, 1rem);
        border-top: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 25%, transparent);
        display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--sd-space-3, 0.75rem);
        color: var(--sd-color-muted, #6b7280); font-size: 0.875rem;
      }
      @media (max-width: 768px) {
        .grid { grid-template-columns: 1fr; gap: var(--sd-space-5, 1.5rem); }
      }
    `,
  ];

  render() {
    return html`
      <footer>
        <div class="grid">
          <div class="brand">
            <slot name="logo"></slot>
            <slot></slot>
            <div class="social"><slot name="social"></slot></div>
          </div>
          <nav class="nav" part="nav"><slot name="nav"></slot></nav>
        </div>
        <div class="bottom"><slot name="legal"></slot></div>
      </footer>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-footer": SdFooter }
}
