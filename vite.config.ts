import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({
  // Relative paths so the build works from any URL (GitHub Pages serves /riv-forge/).
  base: "./",
  plugins: [svelte()],
  server: { host: "127.0.0.1", port: 5174, strictPort: true },
});
