import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  root: "src",
  base: "./",
  plugins: [tailwind()],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    assetsDir: "sky-assets",
    rollupOptions: {
      onwarn(warn, defaultHandler) {
        if (warn.code !== "MODULE_LEVEL_DIRECTIVE") defaultHandler(warn);
      },
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/")) {
            if (id.includes("/recharts/") || id.includes("/d3-"))
              return "charts";
            if (id.includes("/framer-motion/") || id.includes("/motion-"))
              return "motion";
            if (id.includes("/react-dom/") || id.includes("/react/"))
              return "react";
          }
        },
      },
    },
  },
});
