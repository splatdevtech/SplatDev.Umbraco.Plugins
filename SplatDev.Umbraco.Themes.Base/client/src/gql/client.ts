export interface GqlConfig {
  endpoint: string;
  culture: string;
}

export class GqlError extends Error {
  code?: string;
  status?: number;
  constructor(message: string, init: { code?: string; status?: number } = {}) {
    super(message);
    this.name = "GqlError";
    this.code = init.code;
    this.status = init.status;
  }
}

export function readConfig(root: HTMLElement = document.documentElement): GqlConfig {
  return {
    endpoint: root.getAttribute("data-sd-graphql") || "/graphql",
    culture: root.getAttribute("data-sd-culture") || root.getAttribute("lang") || "",
  };
}

const cache = new Map<string, Promise<unknown>>();

/** Test helper: the cache is module-level, so tests clear it between cases. */
export function clearGqlCache(): void {
  cache.clear();
}

export function gql<T>(
  query: string,
  variables?: Record<string, unknown>,
  opts: { config?: GqlConfig; signal?: AbortSignal; fetchImpl?: typeof fetch } = {},
): Promise<T> {
  const config = opts.config ?? readConfig();
  const vars: Record<string, unknown> = { ...variables };
  if (vars.culture === undefined && config.culture) vars.culture = config.culture;

  const key = `${config.endpoint}|${config.culture}|${query}|${JSON.stringify(vars)}`;
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;

  const doFetch = opts.fetchImpl ?? fetch;
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    // The shared fetch deliberately ignores any caller's signal: one caller aborting
    // must not reject everyone sharing the cached promise.
    const created: Promise<T> = (async () => {
      const res = await doFetch(config.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: vars }),
      });
      if (!res.ok) throw new GqlError(`GraphQL request failed (${res.status})`, { status: res.status });
      let json: { data?: T; errors?: { message?: string; extensions?: { code?: string } }[] };
      try {
        json = await res.json();
      } catch {
        throw new GqlError("GraphQL response was not valid JSON", { status: res.status });
      }
      if (json.errors?.length) {
        const first = json.errors[0];
        throw new GqlError(first.message ?? "GraphQL error", { code: first.extensions?.code, status: res.status });
      }
      return json.data as T;
    })();
    p = created;
    cache.set(key, created);
    created.catch(() => {
      if (cache.get(key) === created) cache.delete(key);
    });
  }
  return withSignal(p, opts.signal);
}

/** Rejects for this caller only when its own signal aborts; the shared promise is untouched. */
function withSignal<T>(p: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    p.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}
