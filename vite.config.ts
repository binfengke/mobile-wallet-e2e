import { defineConfig } from "vite";

export default defineConfig({
  root: "dapp",
  server: {
    host: true,
    port: 5173,
    strictPort: true
  },
  preview: {
    host: true,
    port: 4173,
    strictPort: true
  },
  build: {
    outDir: "../dist/dapp",
    emptyOutDir: true
  }
});

