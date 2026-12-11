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
  const p = (async () => {
    const res = await doFetch(config.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: vars }),
      signal: opts.signal,
    });
    if (!res.ok) throw new GqlError(`GraphQL request failed (${res.status})`, { status: res.status });
    const json = (await res.json()) as { data?: T; errors?: { message?: string; extensions?: { code?: string } }[] };
    if (json.errors?.length) {
      const first = json.errors[0];
      throw new GqlError(first.message ?? "GraphQL error", { code: first.extensions?.code, status: res.status });
    }
    return json.data as T;
  })();
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  return p;
}
