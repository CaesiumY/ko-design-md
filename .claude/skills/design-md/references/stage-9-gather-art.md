# /design-md — 9a0 stand-in art

### 9a0. Gather stand-in art

The preview author has no web access, so gather the icons and pictures before the first dispatch. The rule is `.claude/rules/preview.md` 「대체 그림」: which icons come first, which licences count, which sources are out, and when Fluent Emoji is out.

1. List the icon and picture spots the approved design.md's components and the brand's screens need. A tile where the brand's own screen shows a multicolour drawing is a picture spot, and a spot where it shows an icon is an icon spot.
2. For the icons, look in the brand's own openly licensed set first (not when `usage-terms.json` lists 그림 under `answer.without`). Fill the spots it leaves from one substitute set: the one the design.md names, when it is under a licence the rule accepts, or else the closest of the sets the rule lists. For the pictures, pick one drawing style: the one closest to the illustrations the design.md describes, or to the brand's mood when it describes none. Search the openly licensed sets the rule lists, and others under the same licences. Read each source's licence text before you download, and check that it covers the artwork and that the publisher made it. Never take an icon set's shape to be the picture in a picture spot.
3. Save only the files you will use under `{cache_dir}/art/`, and write `{cache_dir}/art/index.md`: one row per file with its file name, the spot it is for, whether that spot is `icon` or `picture`, the set, whether the set is the brand's own, the licence, every copyright line in its licence text and the address. Skip a file with a signature or text drawn into it. Save each set's full licence text as `{cache_dir}/art/licenses/{set}.txt`, with its NOTICE file appended when it has one (a CC0 set needs none). Give a spot without a fitting file a row too, with `none` as its file name: the author draws it.

When nothing fits any spot, pass `art_dir: none`.
