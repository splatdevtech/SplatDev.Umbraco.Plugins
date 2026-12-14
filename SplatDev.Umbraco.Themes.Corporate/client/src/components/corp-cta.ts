import { LitElement, html, css } from "lit";
import { sdBaseStyles } from "@splatdev/themes-core";
import { define } from "../define";

/** The closing call-to-action card. */
export class CorpCta extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { display: block; padding: var(--sd-space-8, 4rem) var(--sd-space-5, 1.5rem); }
      .cta {
        max-width: 1200px; margin: 0 auto;
        padding: clamp(2.5rem, 6vw, 5rem);
        background:
          radial-gradient(40rem 20rem at 100% 0%, color-mix(in srgb, var(--sd-color-accent, #9d7be0) 70%, transparent), transparent 70%),
          var(--sd-color-primary, #8056D1);
        color: #ffffff;
        border-radius: var(--sd-radius, 20px);
        text-align: center;
      }
      ::slotted([slot="title"]) {
        margin: 0 auto; max-width: 36rem; color: inherit;
        font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: clamp(2rem, 4vw, 3rem); line-height: 1.1;
      }
      .body { margin: var(--sd-space-4, 1rem) auto 0; max-width: 34rem; opacity: 0.9; font-size: 1.125rem; }
      ::slotted(:not([slot])) { margin: 0; color: inherit; }
      .actions {
        margin-top: var(--sd-space-6, 2rem);
        display: flex; flex-wrap: wrap; justify-content: center; gap: var(--sd-space-3, 0.75rem);
      }
    `,
  ];

  render() {
    return html`
      <div class="cta" part="cta">
        <slot name="title"></slot>
        <div class="body"><slot></slot></div>
        <div class="actions"><slot name="actions"></slot></div>
      </div>
    `;
  }
}
define("corp-cta", CorpCta);

declare global {
  interface HTMLElementTagNameMap { "corp-cta": CorpCta }
}
