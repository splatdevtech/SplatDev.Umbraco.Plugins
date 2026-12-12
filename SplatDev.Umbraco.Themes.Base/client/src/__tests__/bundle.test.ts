import { describe, expect, it } from "vitest";
import * as lit from "../lit";

describe("shared lit runtime", () => {
  it.each([
    "LitElement", "html", "css", "unsafeCSS", "customElement", "property",
    "state", "classMap", "styleMap", "ifDefined", "repeat",
  ])("exports %s", (name) => {
    expect((lit as Record<string, unknown>)[name]).toBeDefined();
  });
});
