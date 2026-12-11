// Production Cache-Control for the two catalog-mutable path families, fed to
// nitro `routeRules` (which emits them into the Vercel build output). Logo and
// preview URLs cannot carry a version (ADR 0006 keeps `/logos/{slug}.{ext}`
// stable), so freshness is bounded by time instead:
//   - logos: rarely change; a changed logo reaches a returning visitor within 7 days.
//   - previews: change occasionally; HTML and `_runtime` share one value so they
//     go stale together, and an edit reaches visitors within an hour.
// Local `vite dev` / `vite preview` keep `no-cache` (previewCacheHeadersPlugin).
export const productionCacheRouteRules = {
  "/logos/**": {
    headers: {
      "cache-control": "public, max-age=604800, stale-while-revalidate=2592000",
    },
  },
  "/preview/**": {
    headers: {
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  },
}
