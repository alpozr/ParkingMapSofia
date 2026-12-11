import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default {
  base: "/parking-map-sofia/",
  plugins: [
    tailwind(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      manifest: {
        name: "ParkingMap Sofia",
        short_name: "ParkingMap",
        lang: "tr",
        theme_color: "#185ce3",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "./",
        scope: "./",
        icons: [192, 512].map((n) => ({
          src: "icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{html,css,js,woff2,png,json}"],
        maximumFileSizeToCacheInBytes: 7000000,
        cleanupOutdatedCaches: true,
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/\/auth\//],
      },
    }),
  ],
};
