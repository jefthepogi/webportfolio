import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// base "./" lets the built site work from any folder
export default defineConfig({
  plugins: [react(), cloudflare()],
  base: "./"
});
