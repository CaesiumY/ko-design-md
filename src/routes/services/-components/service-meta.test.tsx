// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { ServiceMeta } from "./service-meta"
import type { ServiceFrontmatter } from "@/lib/content-types"

const baseFm: ServiceFrontmatter = {
  name: "Toss",
  slug: "toss",
  category: "finance",
  last_updated: "2026-05-28",
  created_at: "",
  lang: "ko",
}

afterEach(cleanup)

describe("ServiceMeta", () => {
  // The mark sits at the top of the page, so lazy loading only delays it:
  // measured on the built server with a throttled network it arrived ~8x later.
  it("loads the logo at once, since it is on the first screen", () => {
    const { container } = render(
      <ServiceMeta
        frontmatter={{ ...baseFm, logo: "https://getdesign.kr/logos/toss.svg" }}
        tagline="…"
      />
    )
    expect(container.querySelector("img")!.getAttribute("loading")).toBe(
      "eager"
    )
  })

  it("renders both ADDED and UPDATED when created_at and last_updated differ", () => {
    render(
      <ServiceMeta
        frontmatter={{ ...baseFm, created_at: "2026-05-11" }}
        tagline="…"
      />
    )
    expect(screen.getByText(/ADDED · 2026-05-11/)).toBeTruthy()
    expect(screen.getByText(/UPDATED · 2026-05-28/)).toBeTruthy()
  })

  it("renders both ADDED and UPDATED even when the dates are the same — info parity for the lifecycle line", () => {
    render(
      <ServiceMeta
        frontmatter={{
          ...baseFm,
          last_updated: "2026-05-15",
          created_at: "2026-05-15",
        }}
        tagline="…"
      />
    )
    expect(screen.getByText(/ADDED · 2026-05-15/)).toBeTruthy()
    expect(screen.getByText(/UPDATED · 2026-05-15/)).toBeTruthy()
  })

  // created_at is required and CI blocks an empty one (missing-created-at), but
  // the detail page still renders defensively rather than printing "ADDED · ".
  it("omits ADDED entirely when created_at is empty", () => {
    render(<ServiceMeta frontmatter={baseFm} tagline="…" />)
    expect(screen.queryByText(/ADDED/)).toBeNull()
    expect(screen.getByText(/UPDATED · 2026-05-28/)).toBeTruthy()
  })
})
