import type { ReactiveController, ReactiveControllerHost } from "lit";
import { readConfig, type GqlConfig } from "./client";

/**
 * Loads data for a host and exposes its status. It never touches the host's
 * children: the host decides what to render, so server-rendered markup is the
 * fallback when a request fails.
 */
export class GqlController<T> implements ReactiveController {
  status: "idle" | "loading" | "done" | "error" = "idle";
  value?: T;
  error?: unknown;
  private abort?: AbortController;

  constructor(
    private host: ReactiveControllerHost & HTMLElement,
    private run: (cfg: GqlConfig, signal: AbortSignal) => Promise<T>,
  ) {
    host.addController(this);
  }

  hostConnected(): void {
    void this.refresh();
  }

  hostDisconnected(): void {
    this.abort?.abort();
  }

  async refresh(): Promise<void> {
    this.abort?.abort();
    const ac = new AbortController();
    this.abort = ac;
    this.status = "loading";
    this.host.requestUpdate();
    try {
      const value = await this.run(readConfig(), ac.signal);
      if (ac.signal.aborted) return;
      this.value = value;
      this.error = undefined;
      this.status = "done";
    } catch (e) {
      if (ac.signal.aborted) return;
      this.error = e;
      this.status = "error";
      console.warn("[splatdev-themes] GraphQL request failed; keeping server-rendered content.", e);
    }
    this.host.requestUpdate();
  }
}
