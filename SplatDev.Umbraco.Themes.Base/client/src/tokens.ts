import { css } from "lit";

/**
 * Design tokens shared by every kit component. Only var(--sd-*, fallback) is
 * used so a site restyles the kits by setting custom properties on :root.
 */
export const sdBaseStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    font-family: var(--sd-font-body, system-ui, -apple-system, "Segoe UI", sans-serif);
    font-size: var(--sd-font-size, 1rem);
    line-height: var(--sd-line-height, 1.5);
    color: var(--sd-color-text, #1a1a1a);
  }
  :host([hidden]) {
    display: none;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  h1, h2, h3, h4 {
    font-family: var(--sd-font-heading, var(--sd-font-body, system-ui, sans-serif));
    color: var(--sd-color-heading, var(--sd-color-text, #111111));
    margin: 0 0 var(--sd-space-2, 0.5rem);
  }
  a {
    color: var(--sd-color-link, var(--sd-color-primary, #2563eb));
  }
  img {
    max-width: 100%;
    height: auto;
    border-radius: var(--sd-radius, 0.5rem);
  }
  .sd-card {
    background: var(--sd-color-surface, #ffffff);
    border: 1px solid var(--sd-color-border, #e5e7eb);
    border-radius: var(--sd-radius, 0.5rem);
    padding: var(--sd-space-4, 1rem);
    box-shadow: var(--sd-shadow, 0 1px 2px rgba(0, 0, 0, 0.06));
  }
  .sd-button {
    display: inline-block;
    padding: var(--sd-space-2, 0.5rem) var(--sd-space-4, 1rem);
    background: var(--sd-color-primary, #2563eb);
    color: var(--sd-color-on-primary, #ffffff);
    border: 0;
    border-radius: var(--sd-radius, 0.5rem);
    text-decoration: none;
    cursor: pointer;
  }
  .sd-grid {
    display: grid;
    gap: var(--sd-space-4, 1rem);
    grid-template-columns: repeat(auto-fill, minmax(var(--sd-card-min, 16rem), 1fr));
  }
`;
