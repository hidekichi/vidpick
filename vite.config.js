import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// 役割分担:
//   Eleventy (8080) … 記事・HTML の生成とライブリロード
//   Vite     (5173) … CSS/JS の配信と HMR だけ。ページは配信しない
// Vite の root を _site（Eleventy の出力）にすると、出力の書き換えを
// Vite が監視し、入力の変更を Eleventy が監視する二重監視になる。
export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      // Tailwind はクラスを探すために .md/.njk も監視するが、
      // その変更で Vite がページリロードすると Eleventy の再生成と競合する。
      // リロードは Eleventy 側に任せ、Vite は黙って CSS を作り直すだけにする。
      name: "eleventy-content-no-vite-reload",
      handleHotUpdate({ file }) {
        if (/\.(md|njk)$/.test(file)) return [];
      },
    },
  ],

  // public/ は Eleventy の passthrough が担当するので Vite には触らせない
  publicDir: false,

  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    origin: "http://localhost:5173",
    cors: true, // 8080 のページから 5173 のアセットを読むため
    watch: {
      // _site は Eleventy の出力。監視すると再生成のたびに Vite が反応する
      ignored: ["**/_site/**"],
    },
  },

  build: {
    // Eleventy の出力先に直接書き、HTML は消さない。
    // これで scripts/copy-vite-assets.js は不要になる
    outDir: "_site",
    emptyOutDir: false,

    rollupOptions: {
      input: {
        style: path.resolve("src/assets/css/style.css"),
        scripts: path.resolve("src/assets/js/scripts.js"),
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
