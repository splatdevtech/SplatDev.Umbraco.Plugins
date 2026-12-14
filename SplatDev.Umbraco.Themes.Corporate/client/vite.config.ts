import { defineConfig } from "vite";

// Lit and the kit core are loaded once per page by Base; the kit imports them by exact URL
// (a module is identified by its URL, so any other spelling would be a second copy).
const CORE = "/App_Plugins/ThemesBase/dist/core.js";
const LIT = "/App_Plugins/ThemesBase/dist/lit.js";

export default defineConfig({
  base: "/App_Plugins/ThemesCorporate/dist/",
  build: {
    outDir: "../App_Plugins/ThemesCorporate/dist",
    emptyOutDir: true,
    sourcemap: false,
    lib: {
      entry: { corporate: "src/corporate.ts" },
      formats: ["es"],
      fileName: (_format, name) => `${name}.js`,
      cssFileName: "corporate",
    },
    rollupOptions: {
      external: ["lit", /^lit\//, "@splatdev/themes-core"],
      output: {
        paths: (id) =>
          id === "@splatdev/themes-core" ? CORE
          : id === "lit" || id.startsWith("lit/") ? LIT
          : id,
      },
    },
  },
});
