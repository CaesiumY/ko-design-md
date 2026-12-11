import { describe, expect, it } from "vitest"
import { productionCacheRouteRules } from "./cache-headers"

// Literals are written out, not recomputed from the module, so a change to the
// module has to change this test too.
describe("productionCacheRouteRules", () => {
  it("lets browsers keep logos for 7 days, then serve stale for 30 days", () => {
    expect(productionCacheRouteRules["/logos/**"]).toEqual({
      headers: {
        "cache-control":
          "public, max-age=604800, stale-while-revalidate=2592000",
      },
    })
  })

  it("lets browsers keep previews (HTML and _runtime) for 1 hour, then serve stale for 1 day", () => {
    expect(productionCacheRouteRules["/preview/**"]).toEqual({
      headers: {
        "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    })
  })

  it("covers only the two catalog-mutable paths", () => {
    expect(Object.keys(productionCacheRouteRules).sort()).toEqual([
      "/logos/**",
      "/preview/**",
    ])
  })
})
