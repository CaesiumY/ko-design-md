import { describe, expect, it } from "vitest"
import { COLLECTOR_USER_AGENT, CRAWLER_USER_AGENT } from "./user-agent"

// Some sites answer 200 with a blank page to a name that does not start the way
// browsers' and well-known bots' do. The name still has to say who is asking.
describe.each([
  ["the screen collector", COLLECTOR_USER_AGENT, "ko-design-md-board-prep"],
  ["the docs crawler", CRAWLER_USER_AGENT, "ko-design-md-docs-crawler"],
])("the User-Agent of %s", (_, userAgent, name) => {
  it("takes the form of a bot that says who it is", () => {
    expect(userAgent).toMatch(/^Mozilla\/5\.0 \(compatible; [^;]+; \+[^;]+\)$/)
  })

  it("carries its own name and this repository's address", () => {
    expect(userAgent).toContain(`${name}/`)
    expect(userAgent).toContain("+https://github.com/CaesiumY/ko-design-md")
  })
})
