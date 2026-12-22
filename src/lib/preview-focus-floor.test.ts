import { describe, expect, it } from "vitest"
import { unringedInputs } from "./preview-focus-floor"

describe("reading which ring a hidden input gets", () => {
  const doc = (body: string, css: string): string =>
    `<!doctype html><html><head><style>input { position: absolute; opacity: 0; } ${css}</style></head><body>${body}</body></html>`

  it("stops a hidden input with no mark and no rule of its own", () => {
    expect(
      unringedInputs(
        doc('<label><input type="checkbox" name="a"><span></span></label>', "")
      )
    ).toEqual(["name=a"])
  })

  it("passes a mark right after the input", () => {
    expect(
      unringedInputs(
        doc(
          '<label><input type="checkbox" name="a"><span data-pv-mark></span></label>',
          ""
        )
      )
    ).toEqual([])
  })

  it("passes a tile ringed by :has on an ancestor", () => {
    expect(
      unringedInputs(
        doc(
          '<label class="tile"><input class="i" type="radio" name="t"><span>t</span></label>',
          ".tile:has(.i:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual([])
  })

  it("stops a :has rule whose ancestor does not hold the input", () => {
    expect(
      unringedInputs(
        doc(
          '<div class="tile"></div><label><input class="i" type="radio" name="t"><span>t</span></label>',
          ".tile:has(.i:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=t"])
  })

  it("passes a rule leading from the input to another element", () => {
    expect(
      unringedInputs(
        doc(
          '<input id="h1" type="radio" name="h"><div class="stage"><label for="h1" class="dot"></label></div>',
          "#h1:focus-visible ~ .stage .dot { outline: 2px solid; }"
        )
      )
    ).toEqual([])
  })

  it("stops a rule that styles only the hidden input itself", () => {
    expect(
      unringedInputs(
        doc(
          '<input id="h1" type="radio" name="h"><span></span>',
          "#h1:focus-visible { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=h"])
  })

  it("stops a :has rule keyed on another input", () => {
    expect(
      unringedInputs(
        doc(
          '<label class="tile"><input class="i" type="radio" name="t"><span>t</span></label>',
          ".tile:has(.other:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=t"])
  })

  it("stops a rule leading from another input", () => {
    expect(
      unringedInputs(
        doc(
          '<input id="h1" type="radio" name="h"><div class="stage"><label for="h1" class="dot"></label></div>',
          ".other:focus-visible ~ .stage .dot { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=h"])
  })

  it("stops a rule of its own on the element right after the input, which owes the mark", () => {
    expect(
      unringedInputs(
        doc(
          '<label><input class="i" type="checkbox" name="a"><span class="box"></span></label>',
          ".i:focus-visible + span { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=a"])
    expect(
      unringedInputs(
        doc(
          '<label class="cb"><input type="checkbox" name="b"><span class="box"></span></label>',
          ".cb:has(input:focus-visible) .box { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=b"])
  })

  it("reads a sibling rule from this input, not from another one it also fits", () => {
    expect(
      unringedInputs(
        doc(
          '<label><input class="i" type="checkbox" name="a"><span></span></label>' +
            '<label><input class="i" type="checkbox" name="b"><span></span></label>',
          ".i:focus-visible + span { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=a", "name=b"])
  })

  it("reads the whole rule, not its last part: an ancestor it does not have stops it", () => {
    expect(
      unringedInputs(
        doc(
          '<label class="tile"><input class="i" type="radio" name="t"><span>t</span></label>',
          ".nope .tile:has(.i:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=t"])
  })

  it("counts only what this input's focus adds, not what the rule picks anyway", () => {
    for (const css of [":is(.x, .i:focus-visible) .y { outline: 2px solid; }"])
      expect(
        unringedInputs(
          doc(
            '<div class="x"><span class="y"></span></div><label><input class="i" type="radio" name="t"><span>t</span></label>',
            css
          )
        )
      ).toEqual(["name=t"])
    expect(
      unringedInputs(
        doc(
          '<input class="i" type="radio" name="a"><input class="i" type="radio" name="b"><div class="x"><span class="y"></span></div>',
          ".i:not(:focus-visible) ~ .x .y { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=a", "name=b"])
  })

  it("reads each selector of a list apart, so one with no focus excuses nothing", () => {
    expect(
      unringedInputs(
        doc(
          '<div class="x"><span class="y"></span></div><label><input class="i" type="radio" name="t"><span>t</span></label>',
          ".x .y, .zzz:focus-visible { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=t"])
  })

  it.each([
    ["@media (forced-colors: active)", ["name=t"]],
    ["@media screen and (forced-colors)", ["name=t"]],
    ["@media (forced-colors: none)", []],
    ["@media not (forced-colors: active)", []],
    ["@media (forced-colors: active), (min-width: 1px)", []],
    ["@media (forced-colors: active) or (min-width: 1px)", []],
    ["@media (min-width: 600px)", []],
  ])("reads the tile's rule inside %s as %j", (media, expected) => {
    expect(
      unringedInputs(
        doc(
          '<label class="tile"><input class="i" type="radio" name="t"><span>t</span></label>',
          `${media} { .tile:has(.i:focus-visible) { outline: 2px solid; } }`
        )
      )
    ).toEqual(expected)
  })

  it("does not count a rule in a sheet that is only for forced colours", () => {
    expect(
      unringedInputs(
        doc(
          '<label class="tile"><input class="i" type="radio" name="t"><span>t</span></label><style media="(forced-colors: active)">.tile:has(.i:focus-visible) { outline: 2px solid; }</style>',
          ""
        )
      )
    ).toEqual(["name=t"])
  })

  it("leaves an input inside a picture alone, by any image role", () => {
    expect(
      unringedInputs(
        doc(
          '<div role="graphics-document image"><input type="checkbox" name="a"><span></span></div>',
          ""
        )
      )
    ).toEqual([])
  })

  it.each([
    ["its id when it has no name", 'id="k1" class="i"', "id=k1"],
    ["its class when that is all it has", 'class="i"', "class=i"],
    ["its type when it has none of them", "", "type=checkbox"],
  ])("labels an input by %s", (_what, attrs, label) => {
    expect(
      unringedInputs(
        doc(
          `<label><input ${attrs} type="checkbox"><span></span></label>`,
          "input { opacity: 0; }"
        )
      )
    ).toEqual([label])
  })
})
