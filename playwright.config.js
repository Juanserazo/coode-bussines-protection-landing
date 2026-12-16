import { env } from "node:process";
import { defineConfig, devices } from "@playwright/test";

const previewOrigin = "http://127.0.0.1:4400";
const basePath = env.PAGES_SITE_URL ? new URL(env.PAGES_SITE_URL).pathname : "/";
const baseURL = new URL(basePath, previewOrigin);
if (!baseURL.pathname.endsWith("/")) baseURL.pathname += "/";

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/preview.js",
  use: {
    baseURL: baseURL.href,
    reducedMotion: "reduce",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
