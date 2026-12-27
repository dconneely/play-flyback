import { defineConfig } from "vite";

export default defineConfig({
  // Relative, so that the built game can be served from any folder.
  base: "./",
  // three.js alone is larger than the default warning.
  build: { chunkSizeWarningLimit: 900 },
});
