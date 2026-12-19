// The zones of the preview standard (ADR 0015): what every preview shows, in
// what order, under what name.
//
// This is the one place code and guides read the identifiers, titles and
// order from. The preview validator reads it (`preview-standard.ts`). A guide
// points here and does not copy the list: `preview-standard-docs.test.ts`
// fails the preview rules (`.claude/rules/preview.md`) for listing the titles
// or the identifiers, and that file's comment says which forms of a copy it
// reads. The /design-md author prompt and preview rubric, read by agents that
// do not open code, each carry the list as a table, and
// `design-md-skill-preview-standard.test.ts` holds those tables to this one.
// The decision itself is written out in words in ADR 0015 and the
// glossary: changing the list is changing that decision, so those two change
// with it and nothing checks them against this file.

export interface PreviewZone {
  /** The value of `data-pv-zone`, and the tail of the zone title's id. */
  readonly id: string
  /**
   * The zone title, letter for letter. null for the hero, whose title is the
   * preview's `<h1>`.
   */
  readonly title: string | null
  /**
   * Whether every preview has it. A zone that is not required is left out
   * when the entry's DESIGN.md defines no component that belongs in it; which
   * is a reading of the DESIGN.md, so the validator does not ask it.
   */
  readonly required: boolean
}

/** In the order a preview shows them. */
export const PREVIEW_ZONES: ReadonlyArray<PreviewZone> = [
  { id: "hero", title: null, required: true },
  { id: "screens", title: "화면", required: true },
  { id: "buttons", title: "버튼", required: false },
  { id: "inputs", title: "입력", required: false },
  { id: "selection", title: "선택", required: false },
  { id: "navigation", title: "내비게이션", required: false },
  { id: "content", title: "콘텐츠", required: false },
  { id: "feedback", title: "피드백", required: false },
  { id: "brand", title: "브랜드 고유", required: false },
]

/** The zone that holds the screen reproductions, right after the hero. */
export const SCREENS_ZONE = "screens"

/** A zone that carries a title: every zone but the hero. */
export type TitledZone = PreviewZone & { title: string }

/** The zones that carry a title, in order. */
export const TITLED_ZONES: ReadonlyArray<TitledZone> = PREVIEW_ZONES.filter(
  (zone): zone is TitledZone => zone.title !== null
)
