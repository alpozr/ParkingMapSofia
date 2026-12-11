import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4173/parking-map-sofia/";
export default defineConfig({
  testDir: "tests",
  timeout: 30000,
  workers: 2,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    launchOptions: { executablePath: process.env.CHROMIUM },
  },
  webServer: {
    command: "npx vite preview --bypass-lock --strictPort --host 127.0.0.1",
    url: baseURL,
  },
});
