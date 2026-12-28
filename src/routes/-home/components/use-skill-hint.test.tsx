// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { SKILL_INSTALL_CMD } from "@/lib/site-config"
import { UseSkillHint } from "./use-skill-hint"

function stubClipboard(writeText: () => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  })
}

async function clickCopy() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /복사/ }))
    await Promise.resolve()
  })
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("UseSkillHint", () => {
  it("copies the install command", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    stubClipboard(writeText)

    render(<UseSkillHint />)
    await clickCopy()

    expect(writeText).toHaveBeenCalledWith(SKILL_INSTALL_CMD)
  })

  // The button is icon-only with a fixed aria-label, so nothing about the copy
  // reaches a screen reader on its own.
  it("announces the copy through a live region", async () => {
    stubClipboard(vi.fn().mockResolvedValue(undefined))

    render(<UseSkillHint />)
    expect(screen.getByRole("status").textContent).toBe("")

    await clickCopy()

    expect(screen.getByRole("status").textContent).toContain("복사됨")
  })
})
