import { LitElement, html, css } from "lit";
import { sdBaseStyles } from "@splatdev/themes-core";
import { define } from "../define";

/** A single testimonial: the quote, then a photo, name and role. */
export class CorpQuote extends LitElement {
  static styles = [
    sdBaseStyles,
    css`
      :host { display: block; }
      figure {
        margin: 0; padding: clamp(2rem, 5vw, 4rem);
        background: var(--sd-color-ink, #0a0a0a); color: var(--sd-color-surface, #ffffff);
        border-radius: var(--sd-radius, 20px);
        position: relative; overflow: hidden;
      }
      figure::before {
        content: ""; position: absolute; inset: auto -6rem -6rem auto; width: 18rem; height: 18rem; border-radius: 50%;
        background: radial-gradient(circle, color-mix(in srgb, var(--sd-color-primary, #8056D1) 55%, transparent), transparent 70%);
        pointer-events: none;
      }
      blockquote {
        position: relative; margin: 0;
        font-family: var(--sd-font-display, system-ui, sans-serif);
        font-size: clamp(1.375rem, 2.6vw, 2rem); line-height: 1.3; font-weight: 500;
      }
      blockquote::before {
        content: "\\201C"; display: block; height: 0.6em; margin-bottom: var(--sd-space-3, 0.75rem);
        font-size: 4rem; line-height: 1; color: var(--sd-color-accent, #9d7be0);
      }
      ::slotted(:not([slot])) { margin: 0; color: inherit; }
      figcaption {
        position: relative; margin-top: var(--sd-space-6, 2rem);
        display: flex; align-items: center; gap: var(--sd-space-4, 1rem);
      }
      ::slotted([slot="photo"]) {
        width: 3.5rem; height: 3.5rem; border-radius: 50%; object-fit: cover; display: block;
      }
      .name { font-weight: 700; }
      .role { opacity: 0.7; font-size: 0.9375rem; }
    `,
  ];

  render() {
    return html`
      <figure part="quote">
        <blockquote><slot></slot></blockquote>
        <figcaption>
          <slot name="photo"></slot>
          <div>
            <div class="name"><slot name="name"></slot></div>
            <div class="role"><slot name="role"></slot></div>
          </div>
        </figcaption>
      </figure>
    `;
  }
}
define("corp-quote", CorpQuote);

declare global {
  interface HTMLElementTagNameMap { "corp-quote": CorpQuote }
}
