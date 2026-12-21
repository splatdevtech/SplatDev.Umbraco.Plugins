import { LitElement, html, css } from "lit";
import { state } from "lit/decorators.js";
import { sdBaseStyles } from "@splatdev/themes-core";
import { define } from "../define";

/** Violet-on-near-black page hero. Every word in it is the editor's, through slots. */
export class CorpHero extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { display: block; }
      .hero {
        position: relative; overflow: hidden;
        background:
          radial-gradient(60rem 30rem at 85% -10%, color-mix(in srgb, var(--sd-color-primary, #8056D1) 55%, transparent), transparent 70%),
          radial-gradient(40rem 24rem at -10% 110%, color-mix(in srgb, var(--sd-color-accent, #9d7be0) 30%, transparent), transparent 70%),
          var(--sd-color-ink, #0a0a0a);
        color: var(--sd-color-surface, #ffffff);
        padding: clamp(4rem, 10vw, 8rem) var(--sd-space-5, 1.5rem);
      }
      .inner { max-width: 1200px; margin: 0 auto; display: grid; gap: var(--sd-space-7, 3rem); align-items: center; }
      @media (min-width: 900px) { .inner.with-media { grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr); } }
      [hidden] { display: none !important; }
      .eyebrow {
        display: inline-block; margin-bottom: var(--sd-space-4, 1rem);
        padding: var(--sd-space-1, 0.25rem) var(--sd-space-3, 0.75rem);
        border: 1px solid color-mix(in srgb, var(--sd-color-accent, #9d7be0) 60%, transparent);
        border-radius: 999px; color: var(--sd-color-accent, #9d7be0);
        font-size: 0.8125rem; letter-spacing: 0.12em; text-transform: uppercase;
      }
      ::slotted([slot="title"]) {
        margin: 0; color: inherit;
        font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: clamp(2.5rem, 6vw, 4.75rem); line-height: 1.02; letter-spacing: -0.02em; font-weight: 700;
      }
      .lead { margin-top: var(--sd-space-5, 1.5rem); max-width: 38rem; font-size: 1.1875rem; opacity: 0.82; }
      ::slotted([slot="lead"]) { margin: 0; color: inherit; }
      .actions { margin-top: var(--sd-space-6, 2rem); display: flex; flex-wrap: wrap; gap: var(--sd-space-3, 0.75rem); }
      .media { position: relative; }
      ::slotted([slot="media"]) {
        display: block; width: 100%; height: auto;
        border-radius: var(--sd-radius, 20px);
        box-shadow: 0 30px 80px color-mix(in srgb, var(--sd-color-primary, #8056D1) 35%, transparent);
      }
      .badge {
        display: inline-flex; align-items: center; gap: var(--sd-space-2, 0.5rem);
        margin-top: var(--sd-space-4, 1rem);
        padding: var(--sd-space-3, 0.75rem) var(--sd-space-4, 1rem);
        background: var(--sd-color-surface, #ffffff); color: var(--sd-color-ink, #0a0a0a);
        border-radius: calc(var(--sd-radius, 20px) * 0.75);
        box-shadow: 0 16px 40px color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 35%, transparent);
        font-weight: 600;
      }
      @media (min-width: 900px) {
        .with-media .badge { position: absolute; left: calc(-1 * var(--sd-space-6, 2rem)); bottom: var(--sd-space-6, 2rem); margin: 0; }
      }
    `,
  ];

  @state() private filled = new Set<string>();

  private onSlot = (e: Event) => {
    const slot = e.target as HTMLSlotElement;
    const name = slot.name;
    const next = new Set(this.filled);
    if (slot.assignedNodes({ flatten: true }).length) next.add(name); else next.delete(name);
    this.filled = next;
  };

  connectedCallback() {
    super.connectedCallback();
    // Known up front so the first paint already hides the empty regions.
    this.filled = new Set([...this.children].map((c) => c.getAttribute("slot") ?? "").filter(Boolean));
  }

  render() {
    const has = (n: string) => this.filled.has(n);
    const badge = html`<div class="badge" part="badge" ?hidden=${!has("badge")}><slot name="badge" @slotchange=${this.onSlot}></slot></div>`;
    return html`
      <section class="hero" part="hero">
        <div class="inner ${has("media") ? "with-media" : ""}">
          <div class="copy">
            <div class="eyebrow" ?hidden=${!has("eyebrow")}><slot name="eyebrow" @slotchange=${this.onSlot}></slot></div>
            <div class="title"><slot name="title" @slotchange=${this.onSlot}></slot></div>
            <div class="lead" ?hidden=${!has("lead")}><slot name="lead" @slotchange=${this.onSlot}></slot></div>
            <div class="actions" ?hidden=${!has("actions")}><slot name="actions" @slotchange=${this.onSlot}></slot></div>
            ${has("media") ? null : badge}
          </div>
          <div class="media" part="media" ?hidden=${!has("media")}>
            <slot name="media" @slotchange=${this.onSlot}></slot>
            ${has("media") ? badge : null}
          </div>
        </div>
      </section>
    `;
  }
}
define("corp-hero", CorpHero);

declare global {
  interface HTMLElementTagNameMap { "corp-hero": CorpHero }
}
