// The parts of a CI review replay that decide what the replayed bot sees and how
// its answers are counted. scripts/replay-review.ts runs git and claude around
// them.
import { parse } from "yaml"

/** The prompt and model settings the CI review step runs with. */
export type ReviewStep = { prompt: string; model: string; effort: string }

// The parsed YAML is not checked against this type; the typeof checks below are.
type Step = { id?: string; with?: { prompt?: string; claude_args?: string } }

/** Reads the `claude-review` step of the review workflow. */
export function extractReviewStep(workflowYaml: string): ReviewStep {
  const doc = parse(workflowYaml) as {
    jobs?: Record<string, { steps?: Array<Step> }>
  }
  const steps = Object.values(doc.jobs ?? {}).flatMap((job) => job.steps ?? [])
  const step = steps.find((s) => s.id === "claude-review")
  const prompt = step?.with?.prompt
  const args = step?.with?.claude_args
  if (typeof prompt !== "string" || typeof args !== "string") {
    throw new Error(
      "no step with id claude-review and both prompt and claude_args"
    )
  }
  const flag = (name: string): string => {
    const match = new RegExp(`--${name}\\s+(\\S+)`).exec(args)
    if (!match?.[1]) throw new Error(`claude_args has no --${name}`)
    return match[1]
  }
  return { prompt, model: flag("model"), effort: flag("effort") }
}

/**
 * Drops the review standards' evidence bullets (lines opening `- 근거:`, with
 * their continuation lines indented two spaces) that mention any of the given
 * numbers as `#N`. A bullet written after the replayed PR can quote that PR's
 * later findings word for word, which would hand the replayed bot its answers.
 * A continuation written flush left ends the bullet and stays in. Only bullets
 * go: a rule sentence written from that PR stays, see strippedNumbersLeft.
 */
export function stripEvidence(
  standards: string,
  prNumbers: Array<number>
): { text: string; removed: Array<number> } {
  const out: Array<string> = []
  const removed: Array<number> = []
  let bullet: Array<string> = []
  const flush = (): void => {
    const named = [...bullet.join("\n").matchAll(/#(\d+)/g)].map((m) =>
      Number(m[1])
    )
    const hits = prNumbers.filter((n) => named.includes(n))
    if (hits.length > 0) removed.push(...hits)
    else out.push(...bullet)
    bullet = []
  }
  for (const line of standards.split("\n")) {
    if (line.startsWith("- 근거:")) {
      flush()
      bullet.push(line)
    } else if (bullet.length > 0 && line.startsWith("  ")) {
      bullet.push(line)
    } else {
      flush()
      out.push(line)
    }
  }
  flush()
  return { text: out.join("\n"), removed: [...new Set(removed)] }
}

/**
 * The system-prompt addition for a replay: the bot cannot call gh, so it reads
 * the PR's range with git and returns the comment it would have posted.
 */
export function harnessNote(base: string, head: string): string {
  return [
    "[재생 환경 안내] 이 리뷰는 지난 풀 리퀘스트의 한 시점을 다시 돌리는 재생입니다.",
    "gh 명령은 쓸 수 없으니, 지시 가운데 gh 를 쓰는 부분은 아래로 바꿔 읽으세요.",
    `- 변경분: \`git diff ${base}...${head}\``,
    `- 커밋 메시지: \`git log ${base}..${head}\``,
    "- PR 설명: 이 재생에는 없습니다.",
    "- 게시: `gh pr comment` 대신, 게시했을 코멘트 본문 전체를 최종 답으로 출력하세요.",
    "  첫 줄 헤딩과 마지막 머지 판단 줄 형식은 지시 그대로입니다.",
    "- 저장소 파일은 지금 디렉터리에서 직접 읽으세요.",
  ].join("\n")
}

/** One finding the replayed review should raise, as a pattern on its text. */
export type Answer = { id: string; pattern: string }

export type RunScore = {
  name: string
  hits: Record<string, boolean>
  verdict: string
}

/** Marks which answers each review's text matches, with its verdict line. */
export function scoreReviews(
  reviews: Array<{ name: string; text: string }>,
  answers: Array<Answer>
): Array<RunScore> {
  return reviews.map(({ name, text }) => ({
    name,
    hits: Object.fromEntries(
      answers.map((a) => [a.id, new RegExp(a.pattern).test(text)])
    ),
    // The prompt puts the verdict last; a finding may quote one earlier.
    verdict:
      [...text.matchAll(/^머지 판단:\s*(.*)$/gm)].at(-1)?.[1]?.trim() ??
      "(없음)",
  }))
}

/** A markdown table of the marks, per-answer totals and the verdicts. */
export function formatScore(
  scores: Array<RunScore>,
  answers: Array<Answer>
): string {
  const ids = answers.map((a) => a.id)
  const mark = (hit: boolean | undefined): string => (hit ? "O" : "-")
  const total = (id: string): number => scores.filter((s) => s.hits[id]).length
  return [
    `| 실행 | ${ids.join(" | ")} | 머지 판단 | 확인 |`,
    `| --- | ${ids.map(() => "---").join(" | ")} | --- | --- |`,
    ...scores.map(
      (s) =>
        `| ${s.name} | ${ids.map((id) => mark(s.hits[id])).join(" | ")} | ${s.verdict} | |`
    ),
    `| 합계 | ${ids.map(total).join(" | ")} | | |`,
    "",
    // A pattern also matches a sentence quoted inside another finding, so a mark
    // is a lead to read, not a count to publish.
    "O 는 글자가 맞은 후보입니다. 그 문장을 짚은 지적인지 review-*.md 를 읽고 확인 칸에 적으세요.",
  ].join("\n")
}

/**
 * Checks the --answers file: a list of { id, pattern } whose patterns compile.
 * A misnamed key would leave the pattern empty and mark every review.
 */
// eslint-disable-next-line no-restricted-syntax -- parsed JSON from a user's file
export function parseAnswers(json: unknown): Array<Answer> {
  if (!Array.isArray(json))
    throw new Error("--answers must hold a list of { id, pattern }")
  // The items are not checked against this type; the typeof checks below are.
  const items = json as Array<{ id?: string; pattern?: string } | null>
  return items.map((item, i) => {
    const where = `answer ${i + 1}`
    if (typeof item?.id !== "string" || typeof item.pattern !== "string") {
      throw new Error(`${where} needs a string id and a string pattern`)
    }
    if (item.pattern === "") throw new Error(`${where} has an empty pattern`)
    // Scores are keyed by id, so a repeated id would hide the earlier answer.
    if (items.slice(0, i).some((prev) => prev?.id === item.id)) {
      throw new Error(`${where} repeats the id "${item.id}"`)
    }
    try {
      new RegExp(item.pattern)
    } catch (error) {
      throw new Error(`${where}: ${(error as Error).message}`)
    }
    return { id: item.id, pattern: item.pattern }
  })
}

/** Reads --strip: comma-separated PR numbers, or nothing. */
export function parseStrip(value: string): Array<number> {
  if (value === "") return []
  return value.split(",").map((part) => {
    if (!/^\d+$/.test(part) || Number(part) === 0) {
      throw new Error(`--strip takes PR numbers like 851,893, not "${value}"`)
    }
    return Number(part)
  })
}

/**
 * Reads --label. The label names a folder that is emptied before the runs, so it
 * must not name the clone, the output folder itself or a path outside it. Case
 * is ignored for the clone, as Windows and macOS file systems ignore it.
 */
export function parseLabel(value: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.toLowerCase() === "repo") {
    throw new Error(
      `--label takes letters, digits, - and _ other than "repo", not "${value}"`
    )
  }
  return value
}

/** Reads --runs: a positive whole number, written in plain digits. */
export function parseRuns(value: string): number {
  if (!/^\d+$/.test(value) || Number(value) === 0) {
    throw new Error(`--runs takes a positive whole number, not "${value}"`)
  }
  return Number(value)
}

/**
 * The stripped numbers the standards still mention as `#N`, in rule sentences or
 * inline references, where the replayed PR's findings may still show through.
 */
export function strippedNumbersLeft(
  text: string,
  prNumbers: Array<number>
): Array<number> {
  return prNumbers.filter((n) => new RegExp(`#${n}(?!\\d)`).test(text))
}
