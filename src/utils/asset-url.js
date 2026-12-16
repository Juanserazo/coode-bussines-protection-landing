/** @param {string} filename */
export function assetUrl(filename) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return `${base}/assets/${filename}`;
}
