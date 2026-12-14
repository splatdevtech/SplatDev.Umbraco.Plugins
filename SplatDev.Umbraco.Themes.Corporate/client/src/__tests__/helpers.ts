// Shared test helpers. Not a test file itself (the include glob is *.test.ts).
export type LitEl = HTMLElement & { updateComplete: Promise<unknown> };

export async function mount<T extends LitEl = LitEl>(tag: string, attrs: Record<string, string> = {}, inner = ""): Promise<T> {
  const el = document.createElement(tag) as T;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.innerHTML = inner;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

/** Lets pending promise callbacks run, then waits for the element to re-render. */
export async function settle(el: LitEl): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
  }
}

export function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

/** Top-level `selector { body }` rules of a stylesheet, comments and @import removed. */
export function rules(cssText: string): { selector: string; body: string }[] {
  const text = cssText.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]*;/g, "");
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));
}
