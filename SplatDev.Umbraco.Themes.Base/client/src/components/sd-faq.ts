import { LitElement, html, css } from "lit";
import { customElement, property } from "lit/decorators.js";
import { sdBaseStyles } from "../tokens";

let uid = 0;

/**
 * One accordion entry. Put PLAIN TEXT (no heading element) in `slot="question"`:
 * the question sits inside a <button>, which may not contain a heading. The
 * component supplies the heading semantics itself (role="heading" + aria-level,
 * set with `heading-level`, default 3). The answer stays in the light DOM when
 * closed so crawlers read it; it is only hidden from rendering.
 */
@customElement("sd-faq-item")
export class SdFaqItem extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { display: block; border-bottom: 1px solid color-mix(in srgb, var(--sd-color-muted, #6b7280) 30%, transparent); }
      .heading { margin: 0; }
      button {
        display: flex; width: 100%; align-items: center; justify-content: space-between;
        gap: var(--sd-space-4, 1rem);
        padding: var(--sd-space-4, 1rem) 0;
        background: transparent; border: 0; cursor: pointer; text-align: start;
        font: inherit; font-family: var(--sd-font-display, inherit); font-weight: 600;
        color: var(--sd-color-ink, #1a1a1a);
      }
      button:hover { color: var(--sd-color-primary, #2563eb); }
      button:focus-visible { outline: 2px solid var(--sd-color-accent, #2563eb); outline-offset: 2px; border-radius: var(--sd-radius, 0.5rem); }
      .icon { flex: none; width: 1em; height: 1em; transition: transform 0.2s ease; }
      :host([open]) .icon { transform: rotate(180deg); }
      .answer { padding: 0 0 var(--sd-space-4, 1rem); color: var(--sd-color-muted, #6b7280); }
      .answer[hidden] { display: none; }
      @media (prefers-reduced-motion: reduce) { .icon { transition: none; } }
    `,
  ];

  @property({ type: Boolean, reflect: true }) open = false;
  @property({ type: Number, attribute: "heading-level" }) headingLevel = 3;
  private readonly uid = ++uid;

  private toggle() {
    this.open = !this.open; // updated() announces the change, so there is exactly one event
  }
  updated(changed: Map<string, unknown>) {
    // oldValue is undefined only for the initial render, which is not a toggle.
    if (changed.has("open") && changed.get("open") !== undefined) {
      this.dispatchEvent(new CustomEvent("sd-faq-toggle", { detail: { open: this.open }, bubbles: true, composed: true }));
    }
  }

  render() {
    const level = Math.min(6, Math.max(1, Math.round(this.headingLevel) || 3));
    const btnId = `q-${this.uid}`;
    const panelId = `a-${this.uid}`;
    return html`
      <div class="heading" role="heading" aria-level=${level}>
        <button id=${btnId} type="button" part="question" aria-expanded=${this.open ? "true" : "false"}
          aria-controls=${panelId} @click=${() => this.toggle()}>
          <slot name="question"></slot>
          <svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
      <div id=${panelId} class="answer" part="answer" role="region" aria-labelledby=${btnId} ?hidden=${!this.open}>
        <slot></slot>
      </div>
    `;
  }
}

@customElement("sd-faq")
export class SdFaq extends LitElement {
  static styles = [sdBaseStyles, css`:host { display: block; font-family: var(--sd-font-body, inherit); }`];

  @property({ type: Boolean }) single = false;

  private mine(): SdFaqItem[] {
    return [...this.querySelectorAll<SdFaqItem>("sd-faq-item")].filter((i) => i.closest("sd-faq") === this);
  }
  private onToggle = (e: Event) => {
    if (!this.single || !(e as CustomEvent<{ open: boolean }>).detail?.open) return;
    const target = e.target as Element;
    if (target.closest("sd-faq") !== this) return; // a nested faq's toggle is not ours
    for (const item of this.mine()) if (item !== target) item.open = false;
  };
  private normalise = () => {
    if (!this.single) return;
    const open = this.mine().filter((i) => i.open);
    for (const item of open.slice(1)) item.open = false;
  };

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("sd-faq-toggle", this.onToggle);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("sd-faq-toggle", this.onToggle);
  }
  updated(changed: Map<string, unknown>) {
    if (changed.has("single")) this.normalise();
  }

  render() {
    return html`<slot @slotchange=${this.normalise}></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap { "sd-faq": SdFaq; "sd-faq-item": SdFaqItem }
}
