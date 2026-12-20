import { describe, expect, it } from "vitest"
import {
  addToIndex,
  candidateFile,
  checkLogoDecision,
  logoAddresses,
  manifestAddresses,
  pickedLogoFile,
  readLogoIndex,
} from "./logo"

const option = (key: string, file: string, policy = "허용") => ({
  key,
  label: key,
  what: `${file} 를 로고로 놓는다`,
  policy,
  file,
})
const decisions = (...logoOptions: Array<ReturnType<typeof option>>) =>
  JSON.stringify({
    decisions: [
      {
        id: "logo",
        question: "카탈로그 카드에 어느 로고를 놓을까요",
        recommendation: logoOptions[0]?.key ?? "A",
        options: logoOptions,
      },
    ],
  })

const CANDIDATES = [
  { file: "board-prep/logo/icon-aaaa.svg" },
  { file: "board-prep/logo/apple-touch-icon-bbbb.png" },
]

describe("checkLogoDecision", () => {
  it("passes a logo decision whose options are collected candidates", () => {
    expect(
      checkLogoDecision(
        decisions(
          option("A", "board-prep/logo/icon-aaaa.svg"),
          option("B", "board-prep/logo/apple-touch-icon-bbbb.png")
        ),
        CANDIDATES
      )
    ).toEqual([])
  })

  it("asks for a logo decision when the decisions have none", () => {
    expect(
      checkLogoDecision(JSON.stringify({ decisions: [] }), CANDIDATES)
    ).toEqual([
      'the logo is picked at approval, but decisions.json has no "logo" decision',
    ])
  })

  it("names an option whose file is not a collected candidate", () => {
    expect(
      checkLogoDecision(
        decisions(
          option("A", "board-prep/logo/icon-aaaa.svg"),
          option("B", "public/logos/made-up.webp")
        ),
        CANDIDATES
      )
    ).toEqual([
      'logo option B: file "public/logos/made-up.webp" is not a collected candidate (board-prep/logo/index.json)',
    ])
  })
})

describe("pickedLogoFile", () => {
  const text = decisions(
    option("A", "board-prep/logo/icon-aaaa.svg"),
    option("B", "board-prep/logo/apple-touch-icon-bbbb.png")
  )

  it("gives the file of the option the user chose for the logo", () => {
    expect(
      pickedLogoFile(text, [{ id: "logo", key: "B", recommended: false }])
    ).toBe("board-prep/logo/apple-touch-icon-bbbb.png")
  })

  it("gives nothing when the table has no logo decision", () => {
    expect(
      pickedLogoFile(JSON.stringify({ decisions: [] }), [
        { id: "대표색", key: "A", recommended: true },
      ])
    ).toBeNull()
  })
})

describe("logoAddresses", () => {
  it("resolves a page's icon links, manifest and logo images against the page", () => {
    expect(
      logoAddresses(
        {
          links: [
            { rel: "icon", href: "/favicon.ico" },
            { rel: "shortcut icon", href: "/favicon.ico" },
            { rel: "apple-touch-icon", href: "https://cdn.a.test/touch.png" },
            { rel: "mask-icon", href: "mask.svg" },
            { rel: "stylesheet", href: "/site.css" },
          ],
          manifest: "/site.webmanifest",
          images: ["/img/logo.svg", "data:image/png;base64,AAAA"],
        },
        "https://a.test/home/"
      )
    ).toEqual([
      { kind: "icon", url: "https://a.test/favicon.ico" },
      { kind: "apple-touch-icon", url: "https://cdn.a.test/touch.png" },
      { kind: "mask-icon", url: "https://a.test/home/mask.svg" },
      { kind: "manifest", url: "https://a.test/site.webmanifest" },
      { kind: "page-logo", url: "https://a.test/img/logo.svg" },
    ])
  })

  it("reads a manifest's icons against the manifest's own address", () => {
    expect(
      manifestAddresses(
        JSON.stringify({
          icons: [{ src: "icons/512.png" }, { src: "/icons/192.png" }, {}],
        }),
        "https://a.test/app/site.webmanifest"
      )
    ).toEqual([
      { kind: "manifest-icon", url: "https://a.test/app/icons/512.png" },
      { kind: "manifest-icon", url: "https://a.test/icons/192.png" },
    ])
    expect(manifestAddresses("not json", "https://a.test/m.json")).toEqual([])
  })
})

describe("candidateFile", () => {
  const png = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1,
  ])
  const ico = new Uint8Array([0, 0, 1, 0, 1, 0])
  const svg = new TextEncoder().encode(
    '<?xml version="1.0"?>\n<svg xmlns="x"/>'
  )
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])

  it("names a kept format by its bytes, not by the address", () => {
    expect(candidateFile("icon", png)).toMatch(
      /^board-prep\/logo\/icon-[0-9a-f]{12}\.png$/
    )
    expect(candidateFile("icon", ico)).toMatch(/\.ico$/)
    expect(candidateFile("page-logo", svg)).toMatch(
      /^board-prep\/logo\/page-logo-.*\.svg$/
    )
  })

  it("keeps no format the catalog cannot take as it is or by a container change", () => {
    expect(candidateFile("page-logo", jpeg)).toBeNull()
    expect(candidateFile("icon", new TextEncoder().encode("<html>"))).toBeNull()
  })

  it("gives the same bytes the same name", () => {
    expect(candidateFile("icon", png)).toBe(candidateFile("icon", png))
  })
})

describe("addToIndex", () => {
  const entry = (file: string, url: string) => ({
    file,
    kind: "icon" as const,
    url,
    page: "https://a.test/",
  })

  it("keeps one row per file, the first address that gave it", () => {
    const first = addToIndex(null, [
      entry("board-prep/logo/icon-1.png", "https://a.test/a.png"),
    ])
    const again = addToIndex(first, [
      entry("board-prep/logo/icon-1.png", "https://a.test/b.png"),
      entry("board-prep/logo/icon-2.svg", "https://a.test/c.svg"),
    ])
    expect(readLogoIndex(again)).toEqual([
      entry("board-prep/logo/icon-1.png", "https://a.test/a.png"),
      entry("board-prep/logo/icon-2.svg", "https://a.test/c.svg"),
    ])
  })

  it("reads a missing or broken index as no candidates", () => {
    expect(readLogoIndex(null)).toEqual([])
    expect(readLogoIndex("{")).toEqual([])
  })
})
