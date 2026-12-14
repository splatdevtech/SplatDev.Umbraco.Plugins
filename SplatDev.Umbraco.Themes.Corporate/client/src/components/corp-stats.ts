import { LitElement, html, css } from "lit";
import { sdBaseStyles } from "@splatdev/themes-core";
import { define } from "../define";

/**
 * A row of figures. Each stat is a slotted `<div data-stat><strong>…</strong><span>…</span></div>`;
 * the figure and label inside it are styled by kit.css, which ::slotted() cannot reach.
 */
export class CorpStats extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { display: block; }
      .stats {
        display: grid; gap: var(--sd-space-5, 1.5rem);
        grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
      }
      ::slotted([data-stat]) {
        padding: var(--sd-space-5, 1.5rem) var(--sd-space-5, 1.5rem) var(--sd-space-5, 1.5rem) var(--sd-space-5, 1.5rem);
        border-left: 3px solid var(--sd-color-primary, #8056D1);
        background: color-mix(in srgb, var(--sd-color-primary, #8056D1) 6%, var(--sd-color-surface, #ffffff));
        border-radius: 0 var(--sd-radius, 20px) var(--sd-radius, 20px) 0;
      }
    `,
  ];

  render() {
    return html`<div class="stats" part="stats"><slot></slot></div>`;
  }
}
define("corp-stats", CorpStats);

declare global {
  interface HTMLElementTagNameMap { "corp-stats": CorpStats }
}
