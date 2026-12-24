import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  // Tesseract appends the language filename to langPath.
  build: {rollupOptions:{output:{
    assetFileNames: asset => asset.name==="eng.traineddata.gz"
      ? "assets/ocr-[hash]/eng.traineddata.gz"
      : "assets/[name]-[hash][extname]"
  }}},
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "ShramVani — Voice Work & Wage Companion",
        short_name: "ShramVani",
        description: "Voice-first work ledger, WhatsApp UPI billing, and bank scam shield.",
        theme_color: "#006854",
        background_color: "#F8FAFC",
        display: "standalone",
        start_url: "/",
        icons: [
          {
            src: "/mark.svg",
            sizes: "any",
            type: "image/svg+xml",
          },
        ],
      },
      workbox: {
        globIgnores:["**/tesseract-core-*.js","**/worker.min-*.js"],
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        runtimeCaching: [
          {
            urlPattern: /^\/api\/.*/i,
            handler: "NetworkOnly",
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
});
