// Board prep, design board: where the board renderer and the canvas placer
// read and write inside an entry cache, and how the commands read and write a
// file there.
// Both work under `{cache}/board-prep/`, the board's work folder; the
// artboard templates name the same `board-src/` and `board-render/` places.

import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { BOARD_SUFFIX } from "./canvas"

export const BOARD_PREP_DIR = "board-prep"
export const PROJECT_DIR = "board-src/project"
export const RENDER_OUT_DIR = "board-render/out"
export const CANVAS_FILE = "canvas.json"
export const BRIEF_DIR = "board-brief"
export const REVIEW_DIR = "board-review"

/** The board's places under one entry cache (see `entryCache`). */
export function boardPaths(cacheDir: string) {
  const work = join(cacheDir, BOARD_PREP_DIR)
  const src = join(work, PROJECT_DIR)
  const out = (name: string) => join(work, RENDER_OUT_DIR, name)
  const brief = join(work, BRIEF_DIR)
  const review = join(work, REVIEW_DIR)
  return {
    brief,
    boardList: join(brief, "boards.json"),
    decisions: join(brief, "decisions.json"),
    artboardArgs: join(brief, "artboards.json"),
    layout: join(brief, "layout.json"),
    briefText: join(brief, "brief.md"),
    // The value ledger's folder: the evidence list, the layer files, the
    // check and the merged ledger.
    ledgerDir: join(work, "ledger"),
    ledgerSources: join(work, "ledger", "sources.json"),
    ledger: join(work, "ledger", "tokens.json"),
    review,
    reviewArgs: join(review, "review-args.json"),
    boardValues: join(review, "board-values.json"),
    reviewRound: (round: number) => join(review, `board-review-${round}.json`),
    // The revision of round n: the check, the copies the fixes are diffed
    // against, each workflow call's args, the values fix's end marker, the
    // boards picked, the round's end marker, and the user's 한 바퀴 더.
    reviseCheck: (round: number) => join(review, `revise-${round}.json`),
    reviseBefore: (round: number) => join(review, `revise-${round}`),
    reviseValuesArgs: (round: number) =>
      join(review, `revise-${round}-values-args.json`),
    reviseValuesDone: (round: number) =>
      join(review, `revise-${round}-values-done.json`),
    reviseBoards: (round: number) =>
      join(review, `revise-${round}-boards.json`),
    reviseBoardsArgs: (round: number) =>
      join(review, `revise-${round}-boards-args.json`),
    reviseDone: (round: number) => join(review, `revise-${round}-done.json`),
    reviseMore: (round: number) => join(review, `revise-${round}-more.json`),
    src,
    canvas: join(src, CANVAS_FILE),
    board: (name: string) => join(src, `${name}${BOARD_SUFFIX}`),
    out,
    report: (name: string) => join(out(name), "render-report.json"),
    png: (name: string) => join(out(name), `${name}.png`),
  }
}

/** A file's text; null when it is not there. */
export const readOrNull = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8") : null

export const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(path, "utf8")) as T

export const writeJson = (path: string, value: unknown) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
