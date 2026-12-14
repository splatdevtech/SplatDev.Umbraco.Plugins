import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { gql, CASE_STUDIES, sdBaseStyles, type SplatKitCaseStudy } from "@splatdev/themes-core";
import { count, define, safeUrl } from "../define";
import { corpListStyles } from "../styles";

/**
 * "Selected work": server-rendered case-study cards (`<a data-case slot="items">`) with
 * industry filters. A filter asks GraphQL for that industry and shows the result in place
 * of the server cards; "All" puts the server cards back without a request. A failed
 * request keeps the server cards and announces `error-label`; a filter that matches
 * nothing announces `empty-label`.
 */
export class CorpWork extends LitElement {
  static styles = [
    sdBaseStyles,
    corpListStyles,
    css`
      :host { display: block; }
      .filters { display: flex; flex-wrap: wrap; gap: var(--sd-space-2, 0.5rem); margin-bottom: var(--sd-space-5, 1.5rem); }
      .filters button {
        font: inherit; font-size: 0.9375rem; cursor: pointer;
        padding: var(--sd-space-2, 0.5rem) var(--sd-space-4, 1rem);
        border-radius: 999px;
        border: 1px solid color-mix(in srgb, var(--sd-color-ink, #0a0a0a) 18%, transparent);
        background: var(--sd-color-surface, #ffffff); color: var(--sd-color-ink, #0a0a0a);
        transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
      }
      .filters button:hover { border-color: var(--sd-color-primary, #8056D1); }
      .filters button[aria-pressed="true"] {
        background: var(--sd-color-primary, #8056D1); border-color: var(--sd-color-primary, #8056D1); color: #ffffff;
      }
      .filters button:focus-visible { outline: 2px solid var(--sd-color-accent, #9d7be0); outline-offset: 2px; }
    `,
  ];

  /** Comma-separated industry names, one filter each, in order. */
  @property({ type: String }) industries = "";
  /**
   * Optional display labels, comma-separated and parallel to `industries` (the server writes
   * the translated Corp.Industry.* text). A missing or blank label shows the value. Requests
   * always use the value.
   */
  @property({ type: String, attribute: "industry-labels" }) industryLabels = "";
  @property({ type: Number }) first = 6;
  @property({ type: String, attribute: "all-label" }) allLabel = "";
  @property({ type: String, attribute: "filter-label" }) filterLabel = "";
  @property({ type: String, attribute: "error-label" }) errorLabel = "";
  /** Announced when a filter returns no case studies. */
  @property({ type: String, attribute: "empty-label" }) emptyLabel = "";

  /** The pressed filter; "" is "All", which shows the server cards. */
  @state() private active = "";
  @state() private results?: SplatKitCaseStudy[];
  @state() private failed = false;
  @state() private loading = false;
  private abort?: AbortController;

  /** Value → label, from the parallel `industries` / `industry-labels` lists; first label wins. */
  private get labels(): Map<string, string> {
    const values = this.industries.split(",");
    const labels = this.industryLabels.split(",");
    const map = new Map<string, string>();
    values.forEach((v, i) => {
      const value = v.trim();
      const label = (labels[i] ?? "").trim();
      if (value && label && !map.has(value)) map.set(value, label);
    });
    return map;
  }

  private labelFor(value: string): string {
    const labels = this.labels;
    const exact = labels.get(value);
    if (exact) return exact;
    // GraphQL matches industries case-insensitively, so a result may differ in case.
    const lower = value.toLowerCase();
    for (const [k, v] of labels) if (k.toLowerCase() === lower) return v;
    return value;
  }

  private get industryList(): string[] {
    return [...new Set(this.industries.split(",").map((s) => s.trim()).filter(Boolean))];
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.abort?.abort();
    this.abort = undefined;
    this.loading = false;
  }

  private async choose(value: string): Promise<void> {
    // Only the latest click may render: anything still in flight is abandoned.
    this.abort?.abort();
    this.abort = undefined;
    this.active = value;
    this.failed = false;
    if (!value) {
      this.results = undefined;
      this.loading = false;
      return;
    }
    const ac = new AbortController();
    this.abort = ac;
    this.loading = true;
    try {
      const data = await gql<{ caseStudies: SplatKitCaseStudy[] | null }>(
        CASE_STUDIES, { industry: value || null, first: count(this.first, 6) }, { signal: ac.signal });
      if (ac.signal.aborted) return;
      this.results = data?.caseStudies ?? [];
    } catch (e) {
      if (ac.signal.aborted) return;
      // Back to what is on screen: the server cards, i.e. "All".
      this.results = undefined;
      this.active = "";
      this.failed = true;
      console.warn("[splatdev-themes] Case studies request failed; keeping server-rendered content.", e);
    }
    this.loading = false;
    this.abort = undefined;
  }

  private card(c: SplatKitCaseStudy) {
    const img = safeUrl(c.imageUrl);
    return html`<a data-case href=${ifDefined(safeUrl(c.url))}>
      ${img ? html`<img src=${img} alt="" loading="lazy" decoding="async">` : nothing}
      ${c.industry ? html`<span class="tag" data-industry>${this.labelFor(c.industry)}</span>` : nothing}
      <h3>${c.name}</h3>
      ${c.summary ? html`<p>${c.summary}</p>` : nothing}
    </a>`;
  }

  render() {
    const list = this.industryList;
    const showResults = this.results !== undefined;
    const filter = (value: string, label: string) => html`<button type="button"
      aria-pressed=${this.active === value ? "true" : "false"}
      @click=${() => void this.choose(value)}>${label}</button>`;
    return html`
      <sd-section part="section">
        <slot name="title" slot="title"></slot>
        ${list.length
          ? html`<div class="filters" role="group" aria-label=${ifDefined(this.filterLabel || undefined)}>
              ${filter("", this.allLabel)}${list.map((i) => filter(i, this.labelFor(i)))}
            </div>`
          : nothing}
        <div class="status" role="status">${this.failed ? this.errorLabel
          : this.results?.length === 0 ? this.emptyLabel : nothing}</div>
        <div class="grid server" part="items" ?hidden=${showResults} aria-busy=${this.loading ? "true" : "false"}><slot name="items"></slot></div>
        <div class="grid results" part="results" ?hidden=${!showResults} aria-busy=${this.loading ? "true" : "false"}>
          ${repeat(this.results ?? [], (c) => c.key, (c) => this.card(c))}
        </div>
      </sd-section>
    `;
  }
}
define("corp-work", CorpWork);

declare global {
  interface HTMLElementTagNameMap { "corp-work": CorpWork }
}
