import { LitElement, html, css } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";
import { prefersReducedMotion } from "../utils/motion";
import { observeVisibility } from "../utils/observe";

@customElement("sd-section")
export class SdSection extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      section { padding: var(--sd-space-8, 4rem) var(--sd-space-5, 1.5rem); }
      section:not(.full) > .inner { max-width: 1200px; margin: 0 auto; }
      .default { background: transparent; }
      .muted { background: color-mix(in srgb, var(--sd-color-muted, #6b7280) 10%, var(--sd-color-surface, #ffffff)); }
      .inverse { background: var(--sd-color-ink, #1a1a1a); color: var(--sd-color-surface, #ffffff); }
      .brand { background: var(--sd-color-primary, #2563eb); color: #ffffff; }
      .inverse ::slotted(*), .brand ::slotted(*) { color: inherit; }
      .head { margin-bottom: var(--sd-space-5, 1.5rem); }
      .eyebrow { text-transform: uppercase; letter-spacing: 0.12em; font-size: 0.8125rem; color: var(--sd-color-accent, #2563eb); }
      .inverse .eyebrow, .brand .eyebrow { color: inherit; opacity: 0.8; }
      .lead { font-size: 1.125rem; color: var(--sd-color-muted, #6b7280); }
      .inverse .lead, .brand .lead { color: inherit; opacity: 0.85; }
      .actions { margin-top: var(--sd-space-5, 1.5rem); display: flex; flex-wrap: wrap; gap: var(--sd-space-3, 0.75rem); }
      .reveal { transition: opacity 0.7s ease, transform 0.7s ease; }
      .reveal:not([data-revealed]) { opacity: 0; transform: translateY(1.75rem); }
    `,
  ];

  @property({ type: String, reflect: true }) tone: "default" | "muted" | "inverse" | "brand" = "default";
  @property({ type: Boolean }) reveal = false;
  @property({ type: Boolean, attribute: "full-width" }) fullWidth = false;
  @state() private revealed = true;
  private stop?: () => void;

  connectedCallback() {
    super.connectedCallback();
    // Hide before first paint only when a reveal can actually happen.
    this.revealed = !this.reveal || prefersReducedMotion() || typeof IntersectionObserver === "undefined";
  }
  firstUpdated() {
    if (this.reveal && !this.revealed) {
      this.stop = observeVisibility(this, () => (this.revealed = true));
    }
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.stop?.();
  }

  render() {
    const cls = [this.tone, this.fullWidth ? "full" : "", this.reveal ? "reveal" : ""].filter(Boolean).join(" ");
    return html`
      <section class=${cls} part="section" ?data-revealed=${this.revealed}>
        <div class="inner">
          <div class="head">
            <div class="eyebrow"><slot name="eyebrow"></slot></div>
            <h2 class="title"><slot name="title"></slot></h2>
            <div class="lead"><slot name="lead"></slot></div>
          </div>
          <slot></slot>
          <div class="actions"><slot name="actions"></slot></div>
        </div>
      </section>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-section": SdSection }
}
