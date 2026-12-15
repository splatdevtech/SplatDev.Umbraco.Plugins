import { css } from "lit";

/** Shared by corp-work and corp-insights for the cards and rows they render themselves. */
export const corpListStyles = css`
  /* Always in the tree, so a screen reader is already watching it when error-label arrives. */
  .status { color: var(--sd-color-muted, #555555); font-size: 0.9375rem; }
  .status:not(:empty) { margin-bottom: var(--sd-space-4, 1rem); }
  [hidden] { display: none !important; }
  .grid {
    display: grid; gap: var(--sd-space-5, 1.5rem);
    grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
  }
  .rows { display: grid; gap: 0; }
  .grid[aria-busy="true"], .rows[aria-busy="true"] { opacity: 0.6; transition: opacity 0.2s ease; }
  a[data-case], ::slotted(a[data-case]) {
    display: flex; flex-direction: column; gap: var(--sd-space-2, 0.5rem);
    padding: var(--sd-space-4, 1rem);
    background: var(--sd-color-surface, #ffffff);
    color: var(--sd-color-ink, #0a0a0a);
    border: 1px solid color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 10%, transparent);
    border-radius: var(--sd-radius, 20px);
    text-decoration: none;
    transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  }
  a[data-case]:hover, ::slotted(a[data-case]:hover) {
    border-color: var(--sd-color-primary, #8056D1);
    transform: translateY(-2px);
    box-shadow: 0 12px 32px color-mix(in srgb, var(--sd-color-primary, #8056D1) 18%, transparent);
  }
  a[data-article], ::slotted(a[data-article]) {
    display: grid; gap: var(--sd-space-1, 0.25rem);
    padding: var(--sd-space-4, 1rem) 0;
    color: var(--sd-color-ink, #0a0a0a);
    border-bottom: 1px solid color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 12%, transparent);
    text-decoration: none;
  }
  a[data-article]:hover h3, a[data-case]:hover h3 { color: var(--sd-color-primary, #8056D1); }
  a:focus-visible, ::slotted(a:focus-visible) {
    outline: 2px solid var(--sd-color-accent, #9d7be0); outline-offset: 3px;
  }
  img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: calc(var(--sd-radius, 20px) * 0.6); }
  h3 { margin: 0; font-size: 1.25rem; line-height: 1.25; transition: color 0.2s ease; }
  p { margin: 0; color: var(--sd-color-muted, #555555); }
  .tag, time {
    font-size: 0.8125rem; letter-spacing: 0.08em; text-transform: uppercase;
    color: var(--sd-color-primary, #8056D1);
  }
`;
