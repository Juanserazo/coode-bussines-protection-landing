import { defineConfig } from "astro/config";

const pagesUrl = process.env.PAGES_SITE_URL;
const pages = pagesUrl ? new URL(pagesUrl) : undefined;

export default defineConfig({
  site: pages?.origin,
  base: pages?.pathname ?? "/",
  vite: {
    server: {
      proxy: { "/api": process.env.PORTAL_API_ORIGIN ?? "http://127.0.0.1:8766" },
    },
  },
});
