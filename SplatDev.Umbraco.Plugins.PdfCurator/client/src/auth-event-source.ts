/**
 * An EventSource that reads the stream through an authorised fetch.
 *
 * The browser's EventSource cannot send request headers, and on Umbraco 17 the PdfCurator
 * API answers 401 to anything without an Authorization header - so the review queue's live
 * scan progress (`/events`) never connected. It retried every five seconds, logging a 401
 * each time, and the queue only refreshed when reloaded.
 *
 * This keeps the surface PdfCurator.Web's components use - addEventListener for named
 * events, onmessage, onerror, onopen, close and readyState - and parses the same
 * text/event-stream format. It does not reconnect by itself: the components already do
 * that from onerror, exactly as they would for a native EventSource.
 */
export function createAuthEventSource(authFetch: typeof fetch) {
  return class AuthEventSource extends EventTarget {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSED = 2;
    readonly CONNECTING = 0;
    readonly OPEN = 1;
    readonly CLOSED = 2;

    readonly url: string;
    readonly withCredentials = true;
    readyState = 0;
    onopen: ((e: Event) => void) | null = null;
    onmessage: ((e: MessageEvent) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;

    #abort = new AbortController();

    constructor(url: string | URL) {
      super();
      this.url = url.toString();
      void this.#run();
    }

    close(): void {
      this.readyState = 2;
      this.#abort.abort();
    }

    #emit(e: Event): void {
      this.dispatchEvent(e);
      if (e.type === "open") this.onopen?.(e);
      else if (e.type === "error") this.onerror?.(e);
      else if (e.type === "message") this.onmessage?.(e as MessageEvent);
    }

    async #run(): Promise<void> {
      try {
        const res = await authFetch(this.url, {
          headers: { Accept: "text/event-stream" },
          signal: this.#abort.signal,
        });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

        this.readyState = 1;
        this.#emit(new Event("open"));

        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value.replace(/\r\n?/g, "\n");
          let cut: number;
          while ((cut = buffer.indexOf("\n\n")) >= 0) {
            this.#dispatchBlock(buffer.slice(0, cut));
            buffer = buffer.slice(cut + 2);
          }
        }
        throw new Error("stream ended");
      } catch {
        if (this.readyState === 2) return; // closed on purpose
        this.readyState = 2;
        this.#emit(new Event("error"));
      }
    }

    #dispatchBlock(block: string): void {
      let type = "message";
      const data: string[] = [];
      for (const line of block.split("\n")) {
        if (!line || line.startsWith(":")) continue;
        const colon = line.indexOf(":");
        const field = colon < 0 ? line : line.slice(0, colon);
        const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
        if (field === "event") type = value;
        else if (field === "data") data.push(value);
      }
      if (!data.length) return;
      this.#emit(new MessageEvent(type, { data: data.join("\n"), origin: location.origin }));
    }
  };
}
