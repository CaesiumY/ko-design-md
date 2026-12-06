import { describe, expect, it } from "vitest"
import { parseRobots } from "../../../docs-crawler/scripts/crawl/fetch-page"
import { robotsGate } from "./robots"

// The collector asks robots.txt about an address twice (#790): before it opens
// the address it was given, and again about the address the page ended on,
// since a redirect can lead to a path or a host robots.txt closes.

const FILES: Record<string, string> = {
  "https://bank.example": "User-agent: *\nDisallow: /quics",
  "https://m.bank.example": "User-agent: *\nDisallow: /",
  "https://open.example": "",
}

function gate() {
  const read: Array<string> = []
  const disallowedBy = robotsGate((origin) => {
    read.push(origin)
    return Promise.resolve(parseRobots(FILES[origin] ?? ""))
  })
  return { disallowedBy, read }
}

describe("board-prep robots gate", () => {
  it("passes the address given and names the file that closes where it led", async () => {
    const { disallowedBy } = gate()
    expect(await disallowedBy("https://bank.example/")).toBeNull()
    expect(await disallowedBy("https://bank.example/quics?page=main")).toBe(
      "https://bank.example/robots.txt"
    )
  })

  it("asks the host a redirect ended on", async () => {
    const { disallowedBy } = gate()
    expect(await disallowedBy("https://m.bank.example/home")).toBe(
      "https://m.bank.example/robots.txt"
    )
    expect(await disallowedBy("https://open.example/home")).toBeNull()
  })

  it("reads each origin's robots.txt once", async () => {
    const { disallowedBy, read } = gate()
    await disallowedBy("https://bank.example/")
    await disallowedBy("https://bank.example/quics")
    await disallowedBy("https://m.bank.example/")
    expect(read).toEqual(["https://bank.example", "https://m.bank.example"])
  })

  it.each(["about:blank", "chrome-error://chromewebdata/", "not an address"])(
    "does not ask about %s",
    async (address) => {
      const { disallowedBy, read } = gate()
      expect(await disallowedBy(address)).toBeNull()
      expect(read).toEqual([])
    }
  )
})
