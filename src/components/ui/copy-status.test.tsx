// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { CopyStatus } from "./copy-status"

afterEach(cleanup)

describe("CopyStatus", () => {
  it("puts the live region right after the button, not inside it", () => {
    render(
      <CopyStatus copied message="토큰 복사됨">
        <button type="button">복사</button>
      </CopyStatus>
    )

    const button = screen.getByRole("button")
    const status = screen.getByRole("status")
    expect(button.contains(status)).toBe(false)
    expect(button.nextElementSibling).toBe(status)
  })
  it("keeps the region mounted but empty until the copy lands and after it reverts", () => {
    const view = (copied: boolean) => (
      <CopyStatus copied={copied} message="토큰 복사됨">
        <button type="button">복사</button>
      </CopyStatus>
    )
    const { rerender } = render(view(false))
    const status = screen.getByRole("status")
    expect(status.textContent).toBe("")

    rerender(view(true))
    expect(screen.getByRole("status")).toBe(status)
    expect(status.textContent).toBe("토큰 복사됨")

    rerender(view(false))
    expect(screen.getByRole("status")).toBe(status)
    expect(status.textContent).toBe("")
  })

  it("adds no wrapper, so a grid or flex parent still lays out the button itself", () => {
    const { container } = render(
      <CopyStatus copied={false} message="토큰 복사됨">
        <button type="button">복사</button>
      </CopyStatus>
    )

    expect(screen.getByRole("button").parentElement).toBe(container)
  })
})
