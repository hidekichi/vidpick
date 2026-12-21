import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

const siteRoot = path.resolve(process.cwd(), "_site");

export default defineConfig({
  plugins: [tailwindcss()],

  root: siteRoot,

  server: {
    host: "localhost",
    port: 5173,
    open: false,
    fs: {
      allow: [
        path.resolve(process.cwd(), "src"),
        siteRoot,
      ],
    },
    watch: {
      usePolling: true,
      ignored: ["**/_site/assets/css/**"],
    },
  },

  build: {
    outDir: ".vite-build",
    emptyOutDir: true,

    rollupOptions: {
      input: {
        style: path.resolve(siteRoot, "assets/css/style.css"),
        scripts: path.resolve(siteRoot, "assets/js/scripts.js"),
      },

      output: {
        entryFileNames: "assets/js/[name].js",
        chunkFileNames: "assets/js/[name]-[hash].js",

        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith(".css")) {
            return "assets/css/[name][extname]";
          }

          return "assets/[name]-[hash][extname]";
        },
      },
    },
  },
});
