import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// Tests run against Base's client source, so vi.mock("@splatdev/themes-core") works and the
// real sd-* elements are available. The built bundle still imports the absolute URL
// (see vite.config.ts). Lit is deduped so Base's source and this kit share one runtime.
export default defineConfig({
  resolve: {
    alias: {
      "@splatdev/themes-core": resolve(__dirname, "../../SplatDev.Umbraco.Themes.Base/client/src/core.ts"),
    },
    dedupe: ["lit", "lit-html", "lit-element", "@lit/reactive-element"],
  },
  test: {
    environment: "jsdom",
    include: ["src/**/__tests__/*.test.ts"],
  },
});
