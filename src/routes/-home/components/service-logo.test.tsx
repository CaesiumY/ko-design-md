// @vitest-environment jsdom
import { useLayoutEffect } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { ServiceLogo } from "./service-logo"

// The real list comes from public/logos/w72, which is build output and absent
// in a fresh checkout.
vi.mock("virtual:logo-copies", () => ({
  logoCopies: { 72: ["toss-logotype.png"] },
}))

// What each commit put on screen. The final DOM alone cannot tell "the right
// thing on the first commit" from "the wrong thing, then an effect fixed it" —
// `rerender` runs inside act, which flushes that effect before returning.
// The probe takes `logo` so it re-renders with the logo and is not memoized
// away by the compiler; its layout effect runs after that commit's DOM is in.
let frames: Array<"img" | "badge"> = []
function Probe({ logo }: { logo?: string }) {
  useLayoutEffect(() => {
    frames.push(document.querySelector("img") ? "img" : "badge")
  }, [logo])
  return null
}

function Subject({ logo }: { logo?: string }) {
  return (
    <>
      <ServiceLogo name="toss" logo={logo} />
      <Probe logo={logo} />
    </>
  )
}

const A = "https://getdesign.kr/logos/a.svg"
const B = "https://getdesign.kr/logos/b.svg"

beforeEach(() => {
  frames = []
  vi.spyOn(console, "warn").mockImplementation(() => {})
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("ServiceLogo", () => {
  it("loads lazily and decodes off the main thread, with its size attributes", () => {
    const { container } = render(<ServiceLogo name="toss" logo={A} size={24} />)
    const img = container.querySelector("img")!
    expect(img.getAttribute("loading")).toBe("lazy")
    expect(img.getAttribute("decoding")).toBe("async")
    expect(img.getAttribute("width")).toBe("24")
    expect(img.getAttribute("height")).toBe("24")
  })

  it("loads at once when marked eager, for a logo on the first screen", () => {
    const { container } = render(
      <ServiceLogo name="toss" logo={A} size={24} eager />
    )
    expect(container.querySelector("img")!.getAttribute("loading")).toBe(
      "eager"
    )
  })

  it("uses the given size for the width and height attributes", () => {
    const { container } = render(<ServiceLogo name="toss" logo={A} size={80} />)
    const img = container.querySelector("img")!
    expect(img.getAttribute("width")).toBe("80")
    expect(img.getAttribute("height")).toBe("80")
  })

  it("falls back to the initial badge when the logo fails to load", () => {
    const { container } = render(<Subject logo={A} />)
    fireEvent.error(container.querySelector("img")!)
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toBe("T")
  })

  it("draws the new logo from the first commit after the address changes", () => {
    const { container, rerender } = render(<Subject logo={A} />)
    fireEvent.error(container.querySelector("img")!)
    frames = []

    rerender(<Subject logo={B} />)

    expect(frames[0]).toBe("img")
    expect(container.querySelector("img")?.getAttribute("src")).toContain(
      "b.svg"
    )
  })

  // A failure may have been transient, so every address change retries — the
  // same as when an effect reset the flag.
  it("retries an address that failed before when it comes back", () => {
    const { container, rerender } = render(<Subject logo={A} />)
    fireEvent.error(container.querySelector("img")!)
    rerender(<Subject logo={B} />)
    frames = []

    rerender(<Subject logo={A} />)

    expect(frames[0]).toBe("img")
    expect(container.querySelector("img")?.getAttribute("src")).toContain(
      "a.svg"
    )
  })

  it("keeps the badge while the same failed address stays", () => {
    const { container, rerender } = render(<Subject logo={A} />)
    fireEvent.error(container.querySelector("img")!)

    rerender(<Subject logo={A} />)

    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toBe("T")
  })

  it("loads the 3x WebP copy of a PNG logo at 24px, the original at 80px, and the original of an SVG", () => {
    const png = "https://getdesign.kr/logos/toss-logotype.png"
    const home = render(<ServiceLogo name="toss" logo={png} size={24} />)
    expect(home.container.querySelector("img")?.getAttribute("src")).toBe(
      "/logos/w72/toss-logotype.webp"
    )
    cleanup()
    const detail = render(<ServiceLogo name="toss" logo={png} size={80} />)
    expect(detail.container.querySelector("img")?.getAttribute("src")).toBe(
      "/logos/toss-logotype.png"
    )
    cleanup()
    const svg = render(<ServiceLogo name="a" logo={A} size={24} />)
    expect(svg.container.querySelector("img")?.getAttribute("src")).toBe(
      "/logos/a.svg"
    )
  })

  it("retries the original once when the copy fails, then shows the badge", () => {
    const png = "https://getdesign.kr/logos/toss-logotype.png"
    const { container } = render(<Subject logo={png} />)
    const src = () => container.querySelector("img")?.getAttribute("src")
    expect(src()).toBe("/logos/w72/toss-logotype.webp")

    fireEvent.error(container.querySelector("img")!)
    expect(src()).toBe("/logos/toss-logotype.png")

    fireEvent.error(container.querySelector("img")!)
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toBe("T")
  })

  it("tries the copy again for a new address after the original was tried", () => {
    const png = "https://getdesign.kr/logos/toss-logotype.png"
    const { container, rerender } = render(<Subject logo={png} />)
    fireEvent.error(container.querySelector("img")!)
    rerender(<Subject logo={A} />)
    rerender(<Subject logo={png} />)
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "/logos/w72/toss-logotype.webp"
    )
  })
})
