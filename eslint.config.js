import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import globals from "globals";

export default [
  { ignores: [".astro/**", "dist/**", "playwright-report/**", "test-results/**"] },
  {
    ...js.configs.recommended,
    files: ["**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  ...astro.configs["flat/recommended"],
];
