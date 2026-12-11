import { LitElement, html, css } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";

@customElement("sd-nav")
export class SdNav extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { position: sticky; top: 0; z-index: 90; background: transparent; transition: background 0.3s ease, box-shadow 0.3s ease; }
      :host([scrolled]) {
        background: color-mix(in srgb, var(--sd-color-surface, #ffffff) 92%, transparent);
        backdrop-filter: blur(12px);
        box-shadow: 0 4px 24px color-mix(in srgb, var(--sd-color-ink, #1a1a1a) 10%, transparent);
      }
      nav {
        display: flex; align-items: center; justify-content: space-between;
        gap: var(--sd-space-4, 1rem);
        padding: var(--sd-space-4, 1rem) var(--sd-space-6, 2rem);
        transition: padding 0.3s ease;
      }
      :host([scrolled]) nav { padding-top: var(--sd-space-2, 0.5rem); padding-bottom: var(--sd-space-2, 0.5rem); }
      .logo { display: flex; align-items: center; }
      .panel { display: flex; align-items: center; gap: var(--sd-space-5, 1.5rem); }
      .links { display: flex; align-items: center; gap: var(--sd-space-5, 1.5rem); font-weight: 500; }
      ::slotted(a) { color: var(--sd-color-ink, #1a1a1a); text-decoration: none; }
      ::slotted(a:hover) { color: var(--sd-color-primary, #2563eb); }
      .toggle {
        display: none; font: inherit; cursor: pointer;
        background: transparent; color: var(--sd-color-ink, #1a1a1a);
        border: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 40%, transparent);
        border-radius: var(--sd-radius, 0.5rem);
        padding: var(--sd-space-1, 0.25rem) var(--sd-space-3, 0.75rem);
      }
      @media (max-width: 768px) {
        nav { flex-wrap: wrap; padding: var(--sd-space-3, 0.75rem) var(--sd-space-4, 1rem); }
        .toggle { display: inline-block; }
        .panel { display: none; flex-direction: column; align-items: flex-start; width: 100%; }
        .panel.open { display: flex; }
        .links { flex-direction: column; align-items: flex-start; }
      }
    `,
  ];

  @property({ type: Number, attribute: "scroll-threshold" }) scrollThreshold = 50;
  @property({ type: String, attribute: "menu-label" }) menuLabel = "Menu";
  @property({ type: Boolean, reflect: true }) scrolled = false;
  @state() private open = false;

  private onScroll = () => {
    this.scrolled = window.scrollY > this.scrollThreshold;
  };
  private onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && this.open) {
      this.open = false;
      this.shadowRoot?.querySelector<HTMLButtonElement>(".toggle")?.focus();
    }
  };

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("scroll", this.onScroll, { passive: true });
    window.addEventListener("keydown", this.onKey);
    this.onScroll();
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("scroll", this.onScroll);
    window.removeEventListener("keydown", this.onKey);
  }

  render() {
    return html`
      <nav part="nav">
        <div class="logo"><slot name="logo"></slot></div>
        <button class="toggle" type="button" aria-expanded=${this.open ? "true" : "false"}
          aria-controls="panel" @click=${() => (this.open = !this.open)}>${this.menuLabel}</button>
        <div class="panel ${this.open ? "open" : ""}" id="panel" part="panel">
          <div class="links" @click=${() => (this.open = false)}><slot name="links"></slot></div>
          <div class="cta"><slot name="cta"></slot></div>
        </div>
      </nav>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-nav": SdNav }
}
