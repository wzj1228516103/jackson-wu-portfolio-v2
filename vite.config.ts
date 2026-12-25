import { defineConfig } from "vite";

export default defineConfig({
  base: "/",
  publicDir: "public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    target: "es2022",
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("meshopt_decoder")) return "meshopt";
          if (id.includes("node_modules/three")) return "vendor-three";
          if (id.includes("node_modules/marked")) return "vendor-marked";
          return undefined;
        }
      }
    }
  }
});
