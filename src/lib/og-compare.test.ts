// @vitest-environment node
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { compareCards, parseCompareOgArgs } from "./og-compare"

const RED = [224, 0, 48]

function card(x: number, size = { width: 40, height: 20 }): Promise<Buffer> {
  return sharp({ create: { ...size, channels: 3, background: "#ffffff" } })
    .composite([
      {
        input: {
          create: { width: 4, height: 4, channels: 3, background: "#000000" },
        },
        left: x,
        top: 8,
      },
    ])
    .png()
    .toBuffer()
}

async function redColumns(png: Buffer | undefined): Promise<Array<number>> {
  const { data, info } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const columns = new Set<number>()
  for (let i = 0; i < data.length; i += 3) {
    if (RED.every((value, c) => data[i + c] === value)) {
      columns.add((i / 3) % info.width)
    }
  }
  return [...columns].sort((a, b) => a - b)
}

describe("the arguments of compare:og", () => {
  it.each([
    ["none", [], { base: null }],
    ["a commit", ["--base", "HEAD~1"], { base: "HEAD~1" }],
  ])("reads %s", (_, argv, read) => {
    expect(parseCompareOgArgs(argv)).toEqual(read)
  })

  it.each([
    ["an unknown flag", ["--slug", "toss"], "--slug"],
    ["a flag joined to its value", ["--base=HEAD"], "--base=HEAD"],
    ["a commit without its flag", ["HEAD~1"], "HEAD~1"],
    ["a flag with no value", ["--base"], "requires"],
    ["an empty value", ["--base", ""], "requires"],
    ["a blank value", ["--base", " "], "requires"],
    ["a flag as the value", ["--base", "--base"], "requires"],
    ["two commits", ["--base", "a", "--base", "b"], "one commit"],
    ["the same commit twice", ["--base", "a", "--base", "a"], "one commit"],
  ])("refuses %s", (_, argv, named) => {
    expect(parseCompareOgArgs(argv)).toEqual({
      error: expect.stringContaining(named),
    })
  })
})

describe("cards drawn twice", () => {
  it("names only the card that changed, and marks where", async () => {
    const found = await compareCards(
      new Map([
        ["a.png", await card(4)],
        ["b.png", await card(4)],
      ]),
      new Map([
        ["a.png", await card(4)],
        ["b.png", await card(20)],
      ])
    )
    expect(found.same).toEqual(["a.png"])
    expect(found.changed.map(({ name }) => name)).toEqual(["b.png"])
    expect(await redColumns(found.changed[0]?.marked)).toEqual([
      4, 5, 6, 7, 20, 21, 22, 23,
    ])
  })

  it("names a card only one side has", async () => {
    const png = await card(4)
    const found = await compareCards(
      new Map([
        ["both.png", png],
        ["gone.png", png],
      ]),
      new Map([
        ["both.png", png],
        ["new.png", png],
      ])
    )
    expect(found).toEqual({
      same: ["both.png"],
      changed: [],
      onlyBefore: ["gone.png"],
      onlyAfter: ["new.png"],
    })
  })

  it("counts the same pixels in another encoding as the same card", async () => {
    const png = await card(4)
    const again = await sharp(png).png({ compressionLevel: 0 }).toBuffer()
    expect(again.equals(png)).toBe(false)
    const found = await compareCards(
      new Map([["a.png", png]]),
      new Map([["a.png", again]])
    )
    expect(found.same).toEqual(["a.png"])
  })

  it("marks a card that turned grey like any other", async () => {
    const grey = await sharp(await card(4))
      .toColourspace("b-w")
      .png()
      .toBuffer()
    expect((await sharp(grey).metadata()).space).toBe("b-w")
    const found = await compareCards(
      new Map([["a.png", await card(6)]]),
      new Map([["a.png", grey]])
    )
    expect(await redColumns(found.changed[0]?.marked)).toEqual([4, 5, 8, 9])
  })

  it.each([
    ["wider", { width: 42, height: 20 }, { width: 40, height: 20 }, 40, 2],
    ["narrower", { width: 40, height: 20 }, { width: 42, height: 20 }, 40, 2],
    ["taller", { width: 40, height: 22 }, { width: 40, height: 20 }, 0, 40],
    ["shorter", { width: 40, height: 20 }, { width: 40, height: 22 }, 0, 40],
  ])(
    "marks the strip of a card that got %s",
    async (_, now, old, first, count) => {
      const found = await compareCards(
        new Map([["a.png", await card(4, old)]]),
        new Map([["a.png", await card(4, now)]])
      )
      expect(await redColumns(found.changed[0]?.marked)).toEqual(
        Array.from({ length: count }, (__, i) => first + i)
      )
    }
  )
})
