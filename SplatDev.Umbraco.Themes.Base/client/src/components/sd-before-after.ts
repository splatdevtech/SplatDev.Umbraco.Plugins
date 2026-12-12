import { LitElement, html, css } from "lit";
import { customElement, property } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";

@customElement("sd-before-after")
export class SdBeforeAfter extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { position: relative; user-select: none; -webkit-user-select: none; }
      .box {
        position: relative; width: 100%; aspect-ratio: 4 / 3; overflow: hidden;
        border-radius: var(--sd-radius, 0.5rem);
        box-shadow: 0 20px 40px -20px color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 40%, transparent);
      }
      .layer { position: absolute; inset: 0; }
      ::slotted(img) { width: 100%; height: 100%; object-fit: cover; border-radius: 0; display: block; }
      .divider {
        position: absolute; top: 0; bottom: 0; width: 3px; transform: translateX(-50%);
        background: var(--sd-color-surface, #ffffff); pointer-events: none;
        box-shadow: 0 0 14px color-mix(in srgb, #000000 35%, transparent);
      }
      .label {
        position: absolute; top: var(--sd-space-3, 0.75rem);
        padding: var(--sd-space-1, 0.25rem) var(--sd-space-3, 0.75rem);
        border-radius: 999px; font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase;
        color: #ffffff; pointer-events: none;
      }
      .before { left: var(--sd-space-3, 0.75rem); background: color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 60%, transparent); }
      .after { right: var(--sd-space-3, 0.75rem); background: color-mix(in srgb, var(--sd-color-primary, #2563eb) 85%, transparent); }
      input {
        position: absolute; left: var(--sd-space-3, 0.75rem); right: var(--sd-space-3, 0.75rem);
        bottom: var(--sd-space-3, 0.75rem); width: calc(100% - 2 * var(--sd-space-3, 0.75rem));
        accent-color: var(--sd-color-primary, #2563eb); cursor: ew-resize; z-index: 5;
      }
    `,
  ];

  @property({ type: Number }) position = 50;
  @property({ type: String, attribute: "before-label" }) beforeLabel = "Before";
  @property({ type: String, attribute: "after-label" }) afterLabel = "After";

  private onInput(e: Event) {
    this.position = this.clamp(Number((e.target as HTMLInputElement).value));
  }

  private clamp(n: number): number {
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50;
  }

  render() {
    const p = this.clamp(this.position);
    return html`
      <div class="box" part="container">
        <div class="layer"><slot name="before"></slot></div>
        <div class="layer" style="clip-path: inset(0 ${100 - p}% 0 0)"><slot name="after"></slot></div>
        <div class="divider" style="left: ${p}%"></div>
        <span class="label before" aria-hidden="true">${this.beforeLabel}</span>
        <span class="label after" aria-hidden="true">${this.afterLabel}</span>
        <input type="range" min="0" max="100" .value=${String(p)} @input=${this.onInput}
          aria-label="${this.beforeLabel} / ${this.afterLabel}"
          aria-valuetext="${p}% ${this.beforeLabel}" />
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-before-after": SdBeforeAfter }
}
