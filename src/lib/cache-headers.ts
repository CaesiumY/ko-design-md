// Production Cache-Control for the two catalog-mutable path families, fed to
// nitro `routeRules` (which emits them into the host's build output: the Vercel
// config, or `_headers` under the cloudflare_module preset). Logo and
// preview URLs cannot carry a version (ADR 0006 keeps `/logos/{slug}.{ext}`
// stable), so freshness is bounded by time instead:
//   - logos: rarely change; a changed logo reaches a returning visitor within 7 days,
//     or up to 37 days (max-age + 30-day stale-while-revalidate) for one whose
//     first revisit falls in the stale window.
//   - previews: change occasionally; an edit shows within an hour (max-age 1h),
//     or up to about 25 hours (+ 1-day stale-while-revalidate) on a first revisit.
//     HTML and `_runtime` share one value, which only bounds how far apart they
//     can drift (about 25 hours): each response is cached from when it was
//     fetched, so a deploy that changes both together can briefly mix old and
//     new. Keep `_runtime` changes compatible with the previous HTML.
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
