// Board prep, board revision: the rounds as their files under
// `board-review/` show them. The revision command and the approval both read
// them; neither writes here.

import { existsSync, readFileSync, readdirSync } from "node:fs"
import { boardPaths } from "./board-files"
import type { ReviewFinding, ReviewRound, RoundState } from "./revise"

const ROUND_FILE = /^board-review-(\d+)\.json$/

const json = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T

/** The check of one round, as `revise check` writes it. */
export interface RoundCheck {
  round: number
  from: "review" | "user"
  kept: Array<ReviewFinding>
  dropped: Array<{ finding: ReviewFinding; reasons: Array<string> }>
  blocks: number
  ledger: Array<string>
  decisions: Array<string>
}

/** Every round in the entry cache, in round order. */
export function roundStates(cacheDir: string): Array<RoundState> {
  const paths = boardPaths(cacheDir)
  if (!existsSync(paths.review)) return []
  return readdirSync(paths.review)
    .flatMap((name) => {
      const m = ROUND_FILE.exec(name)
      return m ? [Number(m[1])] : []
    })
    .sort((a, b) => a - b)
    .map((round) => {
      const check = existsSync(paths.reviseCheck(round))
        ? json<RoundCheck>(paths.reviseCheck(round))
        : null
      const file = json<ReviewRound>(paths.reviewRound(round))
      return {
        round,
        user: file.from === "user",
        blocks: check === null ? null : check.blocks,
        valuesFixed: existsSync(paths.reviseValuesDone(round)),
        boardsPicked: existsSync(paths.reviseBoards(round)),
        fixed: existsSync(paths.reviseDone(round)),
        more: existsSync(paths.reviseMore(round)),
      }
    })
}

/**
 * The blocking findings the last checked round kept, when the loop ended
 * with some left: what the approval shows at the top.
 */
export function remainingBlocks(cacheDir: string): Array<ReviewFinding> {
  const paths = boardPaths(cacheDir)
  const last = roundStates(cacheDir)
    .filter((r) => r.blocks !== null)
    .at(-1)
  if (last === undefined || last.blocks === 0) return []
  return json<RoundCheck>(paths.reviseCheck(last.round)).kept.filter(
    (f) => f.severity === "block"
  )
}
