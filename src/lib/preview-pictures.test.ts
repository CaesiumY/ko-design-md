import { describe, expect, it } from "vitest"
import { isPictureFile, pictureFile, pictureSlices } from "./preview-pictures"

describe("pictureSlices", () => {
  it("keeps a page no taller than one picture whole", () => {
    expect(pictureSlices(900, { height: 1000, overlap: 80 })).toEqual([
      { y: 0, height: 900 },
    ])
    expect(pictureSlices(1000, { height: 1000, overlap: 80 })).toEqual([
      { y: 0, height: 1000 },
    ])
  })

  it("repeats a band between two pictures and ends at the page's end", () => {
    // 1000 - 80 = 920 a step: 0, 920, 1840; the last one is what is left.
    expect(pictureSlices(2500, { height: 1000, overlap: 80 })).toEqual([
      { y: 0, height: 1000 },
      { y: 920, height: 1000 },
      { y: 1840, height: 660 },
    ])
  })

  it("adds no picture that would show only the repeated band", () => {
    expect(pictureSlices(1920, { height: 1000, overlap: 80 })).toEqual([
      { y: 0, height: 1000 },
      { y: 920, height: 1000 },
    ])
  })

  it("has nothing to show of a page with no height", () => {
    expect(pictureSlices(0, { height: 1000, overlap: 80 })).toEqual([])
  })
})

describe("picture file names", () => {
  it("sorts in reading order", () => {
    expect(pictureFile("dark", 375, 2)).toBe("dark-375-02.png")
  })

  it("claims only the names this stage writes", () => {
    for (const name of ["light-375-01.png", "dark-1440-12.png"]) {
      expect(isPictureFile(name), name).toBe(true)
    }
    for (const name of [
      "logo.png",
      "light-375-01.png.bak",
      "my-light-375-01.png",
      "blue-375-01.png",
      "light-375.png",
    ]) {
      expect(isPictureFile(name), name).toBe(false)
    }
  })
})
