import { defineConfig } from "astro/config";

const pagesUrl = process.env.PAGES_SITE_URL;
const pages = pagesUrl ? new URL(pagesUrl) : undefined;

export default defineConfig({
  site: pages?.origin,
  base: pages?.pathname ?? "/",
});
