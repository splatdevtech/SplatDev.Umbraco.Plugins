import { LitElement, html, css } from "lit";
import { customElement, property } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";
import { prefersReducedMotion } from "../utils/motion";

@customElement("sd-marquee")
export class SdMarquee extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      .wrap {
        overflow: hidden; padding: var(--sd-space-3, 0.75rem) 0;
        background: var(--sd-color-primary, #2563eb); color: #ffffff;
        font-family: var(--sd-font-display, inherit); font-size: 1.25rem;
      }
      .track { display: flex; width: max-content; animation: sd-marquee 30s linear infinite; }
      .track.paused { animation-play-state: paused; }
      .group { display: flex; align-items: center; gap: var(--sd-space-6, 2rem); padding-right: var(--sd-space-6, 2rem); white-space: nowrap; }
      @keyframes sd-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
    `,
  ];

  @property({ type: Number }) speed = 30;
  @property({ type: Boolean, reflect: true }) paused = false;

  connectedCallback() {
    super.connectedCallback();
    if (prefersReducedMotion()) this.paused = true;
  }

  // The second group is a clone of the slotted content so the loop is seamless.
  private onSlot(e: Event) {
    const slot = e.target as HTMLSlotElement;
    const copy = this.shadowRoot?.querySelector(".copy");
    if (!copy) return;
    copy.replaceChildren(...slot.assignedNodes().map((n) => n.cloneNode(true)));
  }

  render() {
    return html`
      <div class="wrap" part="marquee">
        <div class="track ${this.paused ? "paused" : ""}" style="animation-duration: ${this.speed}s">
          <div class="group"><slot @slotchange=${this.onSlot}></slot></div>
          <div class="group copy" aria-hidden="true"></div>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-marquee": SdMarquee }
}
