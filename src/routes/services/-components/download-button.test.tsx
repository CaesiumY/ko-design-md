// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { track } from "@vercel/analytics"
import { DownloadButton } from "./download-button"
import type { Mock } from "vitest"
import { defined } from "@/lib/defined"

vi.mock("@vercel/analytics", () => ({ track: vi.fn() }))

// jsdom implements neither object URLs nor navigation on anchor click, so both
// are stubbed and the assertions read what the button handed them.
let createObjectURL: Mock<(blob: Blob) => string>
let revokeObjectURL: ReturnType<typeof vi.fn>
let clicked: Array<HTMLAnchorElement>
let attachedAtClick: Array<boolean>

beforeEach(() => {
  createObjectURL = vi.fn<(blob: Blob) => string>(() => "blob:toss")
  revokeObjectURL = vi.fn()
  Object.assign(URL, { createObjectURL, revokeObjectURL })
  clicked = []
  attachedAtClick = []
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    clicked.push(this)
    attachedAtClick.push(document.body.contains(this))
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.mocked(track).mockReset()
})

describe("DownloadButton", () => {
  it("saves the raw design.md as {slug}.md", async () => {
    render(<DownloadButton slug="toss" raw="# Toss design.md" />)
    fireEvent.click(screen.getByRole("button", { name: /DESIGN\.md 다운로드/ }))

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const [blob] = defined(
      createObjectURL.mock.calls[0],
      "a createObjectURL call"
    )
    expect(await blob.text()).toBe("# Toss design.md")

    expect(clicked).toHaveLength(1)
    const anchor = defined(clicked[0], "a clicked anchor")
    expect(anchor.download).toBe("toss.md")
    expect(anchor.getAttribute("href")).toBe("blob:toss")
  })

  // Older WebKit drops a click on a detached anchor, and revoking in the same
  // tick can cancel a download that has not started reading the blob.
  it("clicks an attached anchor and revokes the URL only later", () => {
    vi.useFakeTimers()
    try {
      render(<DownloadButton slug="toss" raw="# Toss" />)
      fireEvent.click(screen.getByRole("button"))

      expect(attachedAtClick).toEqual([true])
      const anchor = defined(clicked[0], "a clicked anchor")
      expect(document.body.contains(anchor)).toBe(false)
      expect(revokeObjectURL).not.toHaveBeenCalled()

      vi.runAllTimers()
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:toss")
    } finally {
      vi.useRealTimers()
    }
  })

  it("measures the download under its own event name", () => {
    render(<DownloadButton slug="toss" raw="# Toss" />)
    fireEvent.click(screen.getByRole("button"))

    expect(track).toHaveBeenCalledWith("design_md_download", { slug: "toss" })
  })

  it("still downloads when measurement throws", () => {
    vi.mocked(track).mockImplementation(() => {
      throw new Error("analytics down")
    })
    render(<DownloadButton slug="toss" raw="# Toss" />)

    expect(() => fireEvent.click(screen.getByRole("button"))).not.toThrow()
    expect(clicked).toHaveLength(1)
  })
})
