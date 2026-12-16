import { defineConfig, devices } from "@playwright/test";

const previewOrigin = "http://127.0.0.1:4400";

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/preview.js",
  use: {
    baseURL: previewOrigin,
    reducedMotion: "reduce",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
