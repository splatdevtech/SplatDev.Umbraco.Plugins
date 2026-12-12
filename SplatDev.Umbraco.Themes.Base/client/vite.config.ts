import { defineConfig } from "vite";

export default defineConfig({
  base: "/App_Plugins/ThemesBase/dist/",
  build: {
    outDir: "../App_Plugins/ThemesBase/dist",
    emptyOutDir: true,
    sourcemap: false,
    lib: {
      entry: { lit: "src/lit.ts", core: "src/core.ts" },
      formats: ["es"],
      fileName: (_format, name) => `${name}.js`,
    },
    rollupOptions: {
      output: { chunkFileNames: "chunks/[name]-[hash].js" },
    },
  },
});
