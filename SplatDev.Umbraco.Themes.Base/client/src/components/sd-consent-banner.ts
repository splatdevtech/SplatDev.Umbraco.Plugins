import { LitElement, html, css, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";
import { readConsent, writeConsent, CONSENT_RESET_EVENT } from "../consent";

@customElement("sd-consent-banner")
export class SdConsentBanner extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      .banner {
        position: fixed; left: 0; right: 0; bottom: 0; z-index: 9999;
        background: var(--sd-color-ink, #1a1a1a); color: var(--sd-color-surface, #ffffff);
        padding: var(--sd-space-4, 1rem) var(--sd-space-5, 1.5rem);
        font-size: 0.875rem; line-height: 1.6;
        box-shadow: 0 -4px 24px color-mix(in srgb, #000000 20%, transparent);
      }
      .inner { max-width: 1120px; margin: 0 auto; display: flex; flex-wrap: wrap; align-items: center; gap: var(--sd-space-4, 1rem); }
      .text { flex: 1 1 24rem; }
      ::slotted(a) { color: var(--sd-color-accent, #93c5fd); }
      .actions { display: flex; flex-wrap: wrap; gap: var(--sd-space-3, 0.75rem); }
      button {
        font: inherit; font-weight: 600; cursor: pointer;
        padding: var(--sd-space-2, 0.5rem) var(--sd-space-5, 1.5rem);
        border-radius: var(--sd-radius, 0.5rem); border: 1px solid transparent;
      }
      button:focus-visible { outline: 2px solid var(--sd-color-accent, #93c5fd); outline-offset: 2px; }
      .accept { background: var(--sd-color-primary, #2563eb); color: #ffffff; }
      .reject { background: transparent; color: inherit; border-color: color-mix(in srgb, currentColor 60%, transparent); }
      @media (max-width: 640px) {
        .inner { flex-direction: column; text-align: center; }
        .actions { justify-content: center; }
      }
    `,
  ];

  @property({ type: String, attribute: "accept-label" }) acceptLabel = "Accept all";
  @property({ type: String, attribute: "reject-label" }) rejectLabel = "Essential only";
  @property({ type: String, attribute: "banner-label" }) bannerLabel = "Cookie consent";
  @state() private visible = false;
  private onReset = () => {
    this.visible = true;
  };

  connectedCallback() {
    super.connectedCallback();
    this.visible = readConsent() === null;
    window.addEventListener(CONSENT_RESET_EVENT, this.onReset);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener(CONSENT_RESET_EVENT, this.onReset);
  }

  private choose(all: boolean) {
    writeConsent({ analytics: all, marketing: all });
    this.visible = false;
  }

  render() {
    if (!this.visible) return nothing;
    return html`
      <section class="banner" aria-label=${this.bannerLabel} part="banner">
        <div class="inner">
          <div class="text"><slot></slot></div>
          <div class="actions">
            <button class="reject" type="button" @click=${() => this.choose(false)}>${this.rejectLabel}</button>
            <button class="accept" type="button" @click=${() => this.choose(true)}>${this.acceptLabel}</button>
          </div>
        </div>
      </section>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-consent-banner": SdConsentBanner }
}
