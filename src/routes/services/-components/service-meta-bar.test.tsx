// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { ServiceMetaBar } from "./service-meta-bar"
import type { ServiceFrontmatter } from "@/lib/content-types"

afterEach(cleanup)

function frontmatter(
  overrides: Partial<ServiceFrontmatter> = {}
): ServiceFrontmatter {
  return {
    name: "지마켓",
    slug: "gmarket",
    category: "etc",
    last_updated: "2026-05-14",
    created_at: "2026-05-14",
    lang: "ko",
    ...overrides,
  }
}

describe("ServiceMetaBar", () => {
  it("renders the catalog breadcrumb and last-updated meta in isolation", () => {
    render(<ServiceMetaBar frontmatter={frontmatter()} />)

    expect(screen.getByText("CATALOG")).toBeTruthy()
    expect(screen.getByText("기타")).toBeTruthy()
    expect(screen.getByText(/UPDATED · 2026-05-14/)).toBeTruthy()
  })
})
