import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  webServer: {
    command:
      "vite preview --bypass-lock --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173/idol-empire/",
  },
  use: {
    baseURL: "http://127.0.0.1:4173/idol-empire/",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
});
