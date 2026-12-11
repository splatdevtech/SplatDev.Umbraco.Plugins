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

  // The repeat is made of light-DOM clones in slot="copy": they inherit page styles, and
  // being inert and aria-hidden keeps their links out of the tab order and the a11y tree.
  private recopy = () => {
    for (const old of this.querySelectorAll(":scope > [data-sd-clone]")) old.remove();
    const slot = this.shadowRoot?.querySelector<HTMLSlotElement>("slot:not([name])");
    for (const n of slot?.assignedNodes() ?? []) {
      let clone: Element;
      if (n.nodeType === Node.ELEMENT_NODE) clone = (n as Element).cloneNode(true) as Element;
      else if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) {
        clone = document.createElement("span");
        clone.textContent = n.textContent;
      } else continue;
      clone.removeAttribute("id");
      clone.querySelectorAll("[id]").forEach((d) => d.removeAttribute("id"));
      clone.setAttribute("slot", "copy");
      clone.setAttribute("aria-hidden", "true");
      clone.setAttribute("inert", "");
      clone.setAttribute("data-sd-clone", "");
      this.appendChild(clone);
    }
  };

  firstUpdated() {
    this.recopy();
  }

  render() {
    return html`
      <div class="wrap" part="marquee">
        <div class="track ${this.paused ? "paused" : ""}" style="animation-duration: ${this.speed}s">
          <div class="group"><slot @slotchange=${this.recopy}></slot></div>
          <div class="group" aria-hidden="true"><slot name="copy"></slot></div>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-marquee": SdMarquee }
}
