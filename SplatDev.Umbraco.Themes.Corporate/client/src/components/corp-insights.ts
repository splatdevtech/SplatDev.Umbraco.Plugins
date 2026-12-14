import { LitElement, html, css, nothing } from "lit";
import { property } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { gql, GqlController, ARTICLES, readConfig, sdBaseStyles, type SplatKitArticle } from "@splatdev/themes-core";
import { count, define, safeUrl } from "../define";
import { corpListStyles } from "../styles";

/**
 * "Latest insights": server-rendered article rows (`<a data-article slot="items">`),
 * refreshed once from GraphQL when the element connects. The rows stay when the request
 * fails or returns nothing; a failure is announced to screen readers only (`error-label`).
 */
export class CorpInsights extends LitElement {
  static styles = [
    sdBaseStyles,
    corpListStyles,
    css`
      :host { display: block; }
      /* The server rows are still correct when a refresh fails, so the error is for screen
         readers only. */
      .sr-only {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0;
      }
      a[data-article] { grid-template-columns: 1fr; }
      @media (min-width: 768px) {
        a[data-article] { grid-template-columns: 10rem minmax(0, 1fr); column-gap: var(--sd-space-5, 1.5rem); }
        a[data-article] time { grid-row: span 2; padding-top: 0.3rem; }
      }
    `,
  ];

  @property({ type: Number }) first = 3;
  @property({ type: String, attribute: "error-label" }) errorLabel = "";

  private data = new GqlController<SplatKitArticle[]>(this, async (config, signal) => {
    const res = await gql<{ articles: SplatKitArticle[] | null }>(ARTICLES, { first: count(this.first, 3) }, { config, signal });
    return res?.articles ?? [];
  });

  private date(iso: string | null): string {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat(readConfig().culture || undefined, { dateStyle: "medium" }).format(d);
    } catch {
      return d.toISOString().slice(0, 10);
    }
  }

  private row(a: SplatKitArticle) {
    return html`<a data-article href=${ifDefined(safeUrl(a.url))}>
      ${a.publishDate ? html`<time datetime=${a.publishDate}>${this.date(a.publishDate)}</time>` : nothing}
      <h3>${a.name}</h3>
      ${a.summary ? html`<p>${a.summary}</p>` : nothing}
    </a>`;
  }

  render() {
    const { status, value } = this.data;
    const showResults = status === "done" && !!value?.length;
    return html`
      <sd-section part="section">
        <slot name="title" slot="title"></slot>
        <div class="status sr-only" role="status">${status === "error" ? this.errorLabel : nothing}</div>
        <div class="rows server" part="items" ?hidden=${showResults}><slot name="items"></slot></div>
        <div class="rows results" part="results" ?hidden=${!showResults}>
          ${repeat(showResults ? value! : [], (a) => a.key, (a) => this.row(a))}
        </div>
      </sd-section>
    `;
  }
}
define("corp-insights", CorpInsights);

declare global {
  interface HTMLElementTagNameMap { "corp-insights": CorpInsights }
}
