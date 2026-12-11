// Production Cache-Control for the two catalog-mutable path families, fed to
// nitro `routeRules` (which emits them into the Vercel build output). Logo and
// preview URLs cannot carry a version (ADR 0006 keeps `/logos/{slug}.{ext}`
// stable), so freshness is bounded by time instead:
//   - logos: rarely change; a changed logo reaches a returning visitor within 7 days,
//     or up to 37 days (max-age + 30-day stale-while-revalidate) for one whose
//     first revisit falls in the stale window.
//   - previews: change occasionally; HTML and `_runtime` share one value so they
//     go stale together; an edit shows within an hour (max-age 1h), or up
//     to about 25 hours (+ 1-day stale-while-revalidate) on a first revisit.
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
