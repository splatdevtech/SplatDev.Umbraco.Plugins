/**
 * Registers an element unless its tag is already taken. The bundle can be evaluated more
 * than once on a page (a second URL spelling, a cache-busting query string), and a bare
 * customElements.define would then throw and stop every later element from registering.
 */
export function define(tag: string, ctor: CustomElementConstructor): void {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}

/** A URL from GraphQL, or undefined when it is empty or uses a script-capable scheme. */
export function safeUrl(value: string | null | undefined): string | undefined {
  const v = (value ?? "").trim();
  if (!v) return undefined;
  // Browsers ignore control chars and whitespace inside a scheme, so test with them removed.
  return /^(javascript|data|vbscript):/i.test(v.replace(/[\u0000- ]/g, "")) ? undefined : v;
}

/** A positive whole number from an attribute, or the default when it is missing or not one. */
export function count(value: number, fallback: number): number {
  return Number.isInteger(value) && value > 0 ? value : fallback;
}
