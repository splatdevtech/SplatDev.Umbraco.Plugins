import { LitElement, html, css } from "lit";
import { customElement, property } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";

@customElement("sd-button")
export class SdButton extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { display: inline-block; }
      :host([full-width]) { display: block; }
      .btn {
        display: inline-flex; align-items: center; justify-content: center;
        gap: var(--sd-space-2, 0.5rem);
        font: inherit; font-weight: 600; letter-spacing: 0.02em;
        text-decoration: none; cursor: pointer;
        border: 1px solid transparent;
        border-radius: var(--sd-radius, 0.5rem);
        transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
      }
      .btn:focus-visible { outline: 2px solid var(--sd-color-accent, #2563eb); outline-offset: 2px; }
      .btn:disabled, .btn[aria-disabled="true"] { opacity: 0.5; cursor: not-allowed; }
      .full { width: 100%; }
      .sm { padding: var(--sd-space-1, 0.25rem) var(--sd-space-3, 0.75rem); font-size: 0.875rem; }
      .md { padding: var(--sd-space-2, 0.5rem) var(--sd-space-5, 1.5rem); font-size: 1rem; }
      .lg { padding: var(--sd-space-3, 0.75rem) var(--sd-space-6, 2rem); font-size: 1.125rem; }
      .primary { background: var(--sd-color-primary, #2563eb); color: #ffffff; }
      .primary:hover:not(:disabled) { background: color-mix(in srgb, var(--sd-color-primary, #2563eb) 85%, #000000); }
      .secondary {
        background: var(--sd-color-surface, #ffffff); color: var(--sd-color-primary, #2563eb);
        border-color: color-mix(in srgb, var(--sd-color-primary, #2563eb) 35%, transparent);
      }
      .secondary:hover:not(:disabled) { border-color: var(--sd-color-primary, #2563eb); }
      .outline { background: transparent; color: inherit; border-color: currentColor; }
      .outline:hover:not(:disabled) { background: color-mix(in srgb, currentColor 12%, transparent); }
      .ghost { background: transparent; color: var(--sd-color-muted, #6b7280); }
      .ghost:hover:not(:disabled) { color: var(--sd-color-primary, #2563eb); }
    `,
  ];

  @property({ type: String, reflect: true }) variant: "primary" | "secondary" | "outline" | "ghost" = "primary";
  @property({ type: String, reflect: true }) size: "sm" | "md" | "lg" = "md";
  @property({ type: String }) href?: string;
  @property({ type: Boolean, reflect: true }) disabled = false;
  @property({ type: Boolean, reflect: true, attribute: "full-width" }) fullWidth = false;

  render() {
    const cls = `btn ${this.variant} ${this.size}${this.fullWidth ? " full" : ""}`;
    if (this.href && !this.disabled) {
      return html`<a class=${cls} href=${this.href} part="button"><slot></slot></a>`;
    }
    return html`<button class=${cls} part="button" ?disabled=${this.disabled}><slot></slot></button>`;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-button": SdButton }
}
