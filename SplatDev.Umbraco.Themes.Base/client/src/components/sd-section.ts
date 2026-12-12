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
      .head[hidden], .media[hidden], .items[hidden] { display: none; }
      .layout { display: grid; gap: var(--sd-space-6, 2rem); }
      @media (min-width: 768px) {
        .layout.with-media { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; }
      }
      .media ::slotted(img), .media ::slotted(video), .media ::slotted(picture) { display: block; width: 100%; height: auto; }
      .items {
        display: grid; gap: var(--sd-space-4, 1rem); margin-top: var(--sd-space-5, 1.5rem);
        grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
      }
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
  @state() private hasHead = false;
  @state() private hasMedia = false;
  @state() private hasItems = false;
  private shown = false; // once true it stays true across reconnects
  private stop?: () => void;

  private watch() {
    this.stop?.();
    this.stop = observeVisibility(this, () => {
      this.shown = true;
      this.revealed = true;
    });
  }
  // Each optional wrapper is hidden while nothing is assigned to its slot.
  private updateSlots = () => {
    this.hasHead = !!this.querySelector(':scope > [slot="eyebrow"], :scope > [slot="title"], :scope > [slot="lead"]');
    this.hasMedia = !!this.querySelector(':scope > [slot="media"]');
    this.hasItems = !!this.querySelector(':scope > [slot="items"]');
  };

  connectedCallback() {
    super.connectedCallback();
    if (!this.shown) {
      // Hide before first paint only when a reveal can actually happen.
      this.shown = !this.reveal || prefersReducedMotion() || typeof IntersectionObserver === "undefined";
      this.revealed = this.shown;
      if (!this.shown && this.hasUpdated) this.watch();
    }
    this.updateSlots();
  }
  firstUpdated() {
    if (!this.shown) this.watch();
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
          <div class="layout ${this.hasMedia ? "with-media" : ""}">
            <div class="main">
              <div class="head" ?hidden=${!this.hasHead}>
                <div class="eyebrow"><slot name="eyebrow" @slotchange=${this.updateSlots}></slot></div>
                <div class="title"><slot name="title" @slotchange=${this.updateSlots}></slot></div>
                <div class="lead"><slot name="lead" @slotchange=${this.updateSlots}></slot></div>
              </div>
              <slot></slot>
              <div class="actions"><slot name="actions"></slot></div>
            </div>
            <div class="media" part="media" ?hidden=${!this.hasMedia}><slot name="media" @slotchange=${this.updateSlots}></slot></div>
          </div>
          <div class="items" part="items" ?hidden=${!this.hasItems}><slot name="items" @slotchange=${this.updateSlots}></slot></div>
        </div>
      </section>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-section": SdSection }
}
