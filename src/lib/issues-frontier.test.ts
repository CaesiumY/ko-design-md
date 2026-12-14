import { describe, expect, it } from "vitest"
import {
  buildFrontier,
  checkComplete,
  detachedHeads,
  formatFrontier,
  mentionsIssue,
  readIssuePage,
  readLocalWork,
  readRestIssues,
} from "./issues-frontier"
import { defined } from "./defined"
import type { Frontier, LocalWork, OpenIssue } from "./issues-frontier"

describe("mentionsIssue", () => {
  // Branch names and commit subjects as this repository writes them. The
  // number has to stand on its own: a letter or digit beside it makes it part
  // of something else (a worktree hash, a width, a longer number).
  it.each([
    ["claude/font-apply-877", 877],
    ["claude/649-653-judge-properties", 649],
    ["claude/649-653-judge-properties", 653],
    ["claude/contrast-turned-rect-878", 878],
    ["fix(preview): 글꼴 이름의 공백을 읽는다 (이슈 876)", 876],
    ["fix(audit): 사각형이 뒤집히면 보류한다 (#893)", 893],
    ["docs: #877 후속", 877],
    ["feat/issue_877_fonts", 877],
  ])("finds the number in %s (#%i)", (text, n) => {
    expect(mentionsIssue(text, n)).toBe(true)
  })

  it.each([
    ["claude/catalog-preview-standards-5bce94", 94],
    ["claude/happy-shaw-be0838", 838],
    ["worktree-agent-a6d243f67f8713290", 243],
    ["fix(preview): 375px 에서 넘치는 칸을 고친다", 375],
    ["docs(adr): ADR 0016 의 판정", 16],
    ["claude/font-apply-8770", 877],
    ["claude/font-apply-1877", 877],
    ["", 877],
  ])("does not find #%i in %s", (text, n) => {
    expect(mentionsIssue(text, n)).toBe(false)
  })
})

/** One issue node as the frontier query returns it. */
function node(over: Record<string, object | string | null> = {}) {
  return {
    number: 877,
    title: "글꼴 주소를 적용한다",
    body: "",
    labels: { nodes: [{ name: "enhancement" }, { name: "ready-for-agent" }] },
    assignees: { nodes: [] },
    issueDependenciesSummary: { blockedBy: 0 },
    ...over,
  }
}

function page(
  nodes: Array<object>,
  next: string | null,
  totalCount = nodes.length
) {
  return {
    data: {
      repository: {
        issues: {
          totalCount,
          pageInfo: { hasNextPage: next !== null, endCursor: next ?? "last" },
          nodes,
        },
      },
    },
  }
}

describe("readIssuePage", () => {
  it("reads number, title, labels, assignees and the open-blocker count", () => {
    const read = readIssuePage(
      page(
        [
          node({
            assignees: { nodes: [{ login: "caesiumy" }] },
            issueDependenciesSummary: { blockedBy: 2 },
            body: "Blocked by: #12",
          }),
        ],
        "c1",
        77
      )
    )
    expect(read).toEqual({
      totalCount: 77,
      endCursor: "c1",
      issues: [
        {
          number: 877,
          title: "글꼴 주소를 적용한다",
          body: "Blocked by: #12",
          labels: ["enhancement", "ready-for-agent"],
          assignees: ["caesiumy"],
          openBlockers: 2,
        },
      ],
    })
  })

  it("gives no cursor on the last page, so the caller stops", () => {
    expect(readIssuePage(page([node()], null)).endCursor).toBeNull()
  })

  it("reads a null body as empty", () => {
    const [first] = readIssuePage(page([node({ body: null })], null)).issues
    expect(defined(first, "the issue").body).toBe("")
  })

  it("throws with GitHub's message when the response carries errors", () => {
    expect(() =>
      readIssuePage({
        errors: [{ message: "Field 'blockedBy' doesn't exist" }],
      })
    ).toThrow(/Field 'blockedBy' doesn't exist/)
  })

  it("throws when the response is not the frontier query's shape", () => {
    expect(() => readIssuePage({ data: { repository: null } })).toThrow(
      /issues/
    )
  })
})

// Output as git 2.55 prints it on Windows: `git for-each-ref refs/heads
// --format=%(refname:short)%09%(ahead-behind:origin/main)`, `git log --source
// --format=%S%x09%s` and `git worktree list --porcelain`.
const DETACHED = "f3ea0b05".padEnd(40, "0")
const WORKTREES = [
  "worktree C:/repo",
  "HEAD efd90fb971fdb143a880189622acd73b06bc0110",
  "branch refs/heads/main",
  "",
  "worktree C:/repo/.claude/worktrees/objective-driscoll-56248d",
  "HEAD cf1688b5".padEnd(45, "0"),
  "branch refs/heads/claude/font-apply-877",
  "",
  "worktree C:/repo/.claude/worktrees/agent-abfc87cee895eda42",
  `HEAD ${DETACHED}`,
  "detached",
  "",
].join("\r\n")

describe("readLocalWork", () => {
  it("reads each branch with its commits ahead of origin/main and its worktree", () => {
    const work = readLocalWork(
      "main\t0 3\r\nclaude/font-apply-877\t2 24\nbackup/old-649\t0 90\n",
      "",
      WORKTREES
    )
    expect(work.branches).toEqual([
      { name: "main", ahead: 0, worktree: "repo" },
      {
        name: "claude/font-apply-877",
        ahead: 2,
        worktree: "objective-driscoll-56248d",
      },
      { name: "backup/old-649", ahead: 0, worktree: null },
    ])
  })

  it("reads a branch git could not compare as an unknown count", () => {
    expect(readLocalWork("orphan-877\t\n", "", "").branches).toEqual([
      { name: "orphan-877", ahead: null, worktree: null },
    ])
  })

  it("places each commit on its branch, or on the worktree whose detached HEAD reached it", () => {
    const work = readLocalWork(
      "",
      [
        "claude/font-apply-877\tfix(validate): 글꼴 주소 검사를 고친다",
        `${DETACHED}\tdocs: 분리된 HEAD 의 커밋 (이슈 880)`,
        "claude/quirky\tfix: 탭\t이 든 제목",
      ].join("\r\n"),
      WORKTREES
    )
    expect(work.commits).toEqual([
      {
        subject: "fix(validate): 글꼴 주소 검사를 고친다",
        place: {
          branch: "claude/font-apply-877",
          worktree: "objective-driscoll-56248d",
        },
      },
      {
        subject: "docs: 분리된 HEAD 의 커밋 (이슈 880)",
        place: { branch: null, worktree: "agent-abfc87cee895eda42" },
      },
      {
        subject: "fix: 탭\t이 든 제목",
        place: { branch: "claude/quirky", worktree: null },
      },
    ])
  })

  it("lists the detached HEADs the log has to start from", () => {
    expect(detachedHeads(WORKTREES)).toEqual([DETACHED])
  })

  it("reads empty output as no local work", () => {
    expect(readLocalWork("", "", "")).toEqual({ branches: [], commits: [] })
    expect(detachedHeads("")).toEqual([])
  })
})

/** The first row of a frontier, which these tests build from one issue. */
function firstRow(frontier: Frontier) {
  return defined(frontier.rows[0], "the frontier's first row")
}

function issue(number: number, over: Partial<OpenIssue> = {}): OpenIssue {
  return {
    number,
    title: `이슈 ${number}`,
    body: "",
    labels: [],
    assignees: [],
    openBlockers: 0,
    ...over,
  }
}

const NO_WORK: LocalWork = { branches: [], commits: [] }

describe("buildFrontier", () => {
  it("keeps an issue with no blocker and no trace as free to start", () => {
    expect(buildFrontier([issue(330)], NO_WORK)).toEqual({
      rows: [{ issue: issue(330), clues: [] }],
      blocked: [],
    })
  })

  it("drops an issue with an open blocker in GitHub's issue dependencies", () => {
    const blocked = issue(882, { openBlockers: 1 })
    expect(buildFrontier([issue(330), blocked], NO_WORK)).toEqual({
      rows: [{ issue: issue(330), clues: [] }],
      blocked: [blocked],
    })
  })

  it("drops an issue whose Blocked by line names an issue that is still open", () => {
    const waiting = issue(883, {
      body: "Part of #700\r\nBlocked by: #12, #882\r\n\r\n요약",
    })
    const frontier = buildFrontier([issue(882), waiting], NO_WORK)
    expect(frontier.blocked).toEqual([waiting])
  })

  it.each([
    ["a Blocked by line whose issues are all closed", "Blocked by: #12, #13"],
    [
      "blocked by in the middle of a sentence",
      "이 일은 is blocked by #882 일 수도 있다",
    ],
    ["a Blocked by line naming no issue", "Blocked by: 디자인 결정"],
    ["a blocker in another repository", "Blocked by: other/repo#882"],
    [
      "a line that starts with blocked by as prose",
      "Blocked by design, we keep #882 open",
    ],
    ["a longer word after blocked", "Blocked bystander #882"],
    ["a colon after a later word", "Blocked by design: see #882"],
    // The full form of this repository's own issue is not read: the logic does
    // not know the repository's name.
    [
      "this repository's issue in full form",
      "Blocked by: CaesiumY/ko-design-md#882",
    ],
    [
      "this repository's issue as an address",
      "Blocked by: https://github.com/CaesiumY/ko-design-md/issues/882",
    ],
    [
      "a Blocked by heading with no issue under it",
      "## Blocked by\n\nNone - can start immediately",
    ],
    [
      "an issue named after the Blocked by section ends",
      "## Blocked by\n\n#12\n\n## Notes\n\n#882 과 비슷하다",
    ],
    [
      "an issue named after a rule ends the section",
      "## Blocked by\n\n#12\n\n---\n\n#882",
    ],
    ["an issue named after a *** rule", "## Blocked by\n\n#12\n\n***\n\n#882"],
    ["an issue named after a ___ rule", "## Blocked by\n\n#12\n\n___\n\n#882"],
    [
      "an issue named after an empty heading",
      "## Blocked by\n\n#12\n\n##\n\n#882",
    ],
    [
      "a Blocked by heading inside a code block",
      "```md\n## Blocked by\n\n#882\n```",
    ],
    [
      "a Blocked by line whose bold next word is not an issue",
      "Blocked by **design**, see #882",
    ],
    [
      "an issue in the paragraph after a Blocked by: list",
      "Blocked by:\n- #12\n\n관련: #882",
    ],
    [
      "a list under a Blocked by line that names something",
      "Blocked by: 없음\n- #882",
    ],
    [
      "an issue after a heading that ends a Blocked by: list",
      "Blocked by:\n- #12\n## 메모\n#882",
    ],
    [
      "a paragraph after a blank line under a bold Blocked by line",
      "**Blocked by**\n\n관련: #882",
    ],
    [
      "a paragraph after a blank line under a bare Blocked by line",
      "Blocked by\n\n관련: #882",
    ],
    [
      "a Blocked by line inside a code block",
      "## 재현\n\n```\nBlocked by: #882\n```",
    ],
    ["a Blocked by line inside an HTML comment", "<!-- Blocked by: #882 -->"],
    [
      "an issue inside an HTML comment in the section",
      "## Blocked by\n\n<!-- 예: #882 -->\nNone",
    ],
    [
      "an issue inside an HTML comment over several lines",
      "## Blocked by\n\n<!--\n#882\n-->\nNone",
    ],
    [
      "an issue inside a comment opened mid-line and closed later",
      "## Blocked by\n\n예 <!-- #882\n-->\nNone",
    ],
    [
      "an issue after an HTML comment never closed",
      "## Blocked by\n\n<!-- 예시\n#882",
    ],
    [
      "a Blocked by line in a code block on a list item",
      "- ```\n  Blocked by: #882\n  ```",
    ],
    // GitHub ends the item's block at the unindented `x`, so the fence line
    // after it opens a new block, and the Blocked by line is drawn as code.
    [
      "a Blocked by line after a block whose code is not indented under its item",
      "- ```\nx\n```\nBlocked by: #882",
    ],
    [
      "a Blocked by line in a block indented under a numbered item",
      "1. 템플릿 예:\n\n    ```md\n    Blocked by: #882\n    ```",
    ],
    [
      "a Blocked by line in a block indented under a nested item",
      "- a\n  - b\n\n    ```md\n    Blocked by: #882\n    ```",
    ],
    [
      "a Blocked by line in a block under a third-level item",
      "- a\n  - b\n    - c\n\n        ```md\n        Blocked by: #882\n        ```",
    ],
    ["an issue inside a ~~~ code block", "## Blocked by\n\n~~~\n#882\n~~~"],
    [
      "an issue after a ~~~ line inside a ``` block",
      "## Blocked by\n\n```\n~~~\n#882\n```",
    ],
    [
      "an issue inside a code block never closed",
      "## Blocked by\n\n```\n#12\n\n#882",
    ],
    [
      "an issue after a fence line with text, which does not close the block",
      "## Blocked by\n\n```\n``` js\n#882\n```",
    ],
  ])("keeps an issue with %s", (_, body) => {
    const frontier = buildFrontier([issue(882), issue(883, { body })], NO_WORK)
    expect(frontier.blocked).toEqual([])
  })

  it.each([
    ["in bold", "**Blocked by:** #882"],
    ["in lower case", "blocked by: #882"],
    ["without a colon", "Blocked by #882"],
    ["as a list item", "- Blocked by: #882"],
    ["as a numbered item", "1. Blocked by: #882"],
    ["as a quote", "> Blocked by: #882"],
    ["with a hyphen", "Blocked-by: #882"],
    ["after a closed blocker", "Blocked by: #12, #882"],
    ["with a word before the reference", "Blocked by: 이슈 #882"],
    ["with a link", "Blocked by: [#882](https://github.com/o/r/issues/882)"],
    ["in code", "Blocked by: `#882`"],
    ["in parentheses without a colon", "Blocked by (#882)"],
    ["as a checkbox item", "- [ ] Blocked by #882"],
    ["as a list item in a quote", "> - Blocked by: #882"],
    ["as a quote with no space", ">Blocked by: #882"],
    ["with two spaces", "Blocked  by: #882"],
  ])("drops an issue whose Blocked by line is written %s", (_, body) => {
    const waiting = issue(883, { body })
    expect(buildFrontier([issue(882), waiting], NO_WORK).blocked).toEqual([
      waiting,
    ])
  })

  it.each([
    [
      "one per line as a list",
      "## Parent\n\n#380\n\n## Blocked by\n\n- #384 — 파일럿\n",
    ],
    ["on the line below", "## Blocked by\r\n\r\n#968\r\n"],
    ["in a comma list", "### Blocked by\n#12, #882"],
    ["on the heading line", "## Blocked by: #882"],
    ["in a bold heading", "## **Blocked by**\n\n#882"],
    ["in a list under a Blocked by: line", "Blocked by:\n- #882"],
    [
      "in a list after two blank lines under a Blocked by: line",
      "Blocked by:\n\n\n- #882",
    ],
    [
      "after inline code written with three backticks",
      "```pnpm issues:frontier```\n\nBlocked by: #882",
    ],
    [
      "after a backtick line whose info string has a backtick",
      "``` js`x\n\nBlocked by: #882",
    ],
    [
      "after a ~~~ line whose info string has a backtick",
      "~~~ js`x\n#12\n~~~\nBlocked by: #882",
    ],
    ["on a line with the issue number in bold", "Blocked by **#882**"],
    [
      "on a line with the issue number in underscore bold",
      "Blocked by __#882__",
    ],
    ["on a line with a space before the colon", "Blocked by : #882"],
    ["on a bold line with a space before the colon", "**Blocked by** : #882"],
    [
      "in a loose list under a Blocked by: line",
      "Blocked by:\n\n- #1\n\n- #882\n",
    ],
    [
      "in an indented line after a blank line in an item",
      "Blocked by:\n- #1\n\n  also #882",
    ],
    ["in the second item of a loose list", "Blocked by:\n- #1\n\n- #882\n"],
    [
      "in a loose numbered list under a bold line",
      "**Blocked by:**\n\n1. #1\n\n2. #882",
    ],
    [
      "after a nested Blocked by heading inside the section",
      "## Blocked by\n### Blocked by\n#12\n### 다른\n#882",
    ],
    [
      "after a code block opened on a list item",
      "- ```\n  code\n  ```\nBlocked by: #882",
    ],
    [
      "after a code block opened on a numbered item",
      "1. ```bash\n   x\n   ```\nBlocked by: #882",
    ],
    ["after a code block in a quote", "> ```\n> #12\n> ```\nBlocked by: #882"],
    [
      "after an unclosed code block in a quote",
      "> ```\n> x\n\nBlocked by: #882",
    ],
    [
      "after an unclosed code block in a list item",
      "- ```\n  x\n\nBlocked by: #882",
    ],
    [
      "after an unclosed code block on an indented item",
      "    - ```\nBlocked by: #882",
    ],
    [
      "in a four-space fence after a rule drawn with dashes",
      "- - -\n    ```\n    Blocked by: #882\n    ```",
    ],
    [
      "in a fence under a list marker inside indented code",
      "    - x\n      ```\n      Blocked by: #882\n      ```",
    ],
    [
      "in a deep fence under an item whose text is indented code",
      "-      code\n\n        ```\n        Blocked by: #882\n        ```",
    ],
    [
      "in a four-space fence after a list marker inside a comment",
      "<!--\n- 예: #1 -->\n\n    ```\n    Blocked by: #882\n    ```",
    ],
    [
      "in a four-space fence after a comment holding a list",
      "<!--\n- 예\n  -->\n\n    ```\n    Blocked by: #882\n    ```",
    ],
    // Past the list a four-space fence is indented code, which is read as text.
    [
      "in a four-space fence after a paragraph ends the list",
      "- a\n\npara\n\n    ```\n    Blocked by: #882\n    ```",
    ],
    [
      "after a block indented under a numbered item",
      "1. 예:\n\n    ```\n    x\n    ```\nBlocked by: #882",
    ],
    ["on an underscore bold Blocked by: line", "__Blocked by:__ #882"],
    [
      "in a list under an underscore bold Blocked by line",
      "__Blocked by__\n- #882",
    ],
    ["in an underscore bold heading", "## __Blocked by__\n\n#882"],
    [
      "in a lower heading inside the section",
      "## Blocked by\n### Waiting on #882",
    ],
    ["in a list under a bare Blocked by line", "Blocked by\n- #882"],
    ["in a list under a bold Blocked by line", "**Blocked by**\n- #882"],
    [
      "in a list after a blank line under a Blocked by: line",
      "Blocked by:\n\n- #12\n- #882",
    ],
    ["on the line under a bold Blocked by: line", "**Blocked by:**\n#882"],
    ["in a hyphenated heading", "## Blocked-by\n\n#882"],
    [
      "after a fence indented four spaces, which is not a fence",
      "## Blocked by\n\n    ```\n#882",
    ],
    [
      "after a code block that quotes an unclosed comment",
      "```\n<!-- x\n```\n## Blocked by\n\n#882",
    ],
    [
      "as a line after a code block that quotes an unclosed comment",
      "```html\n<!-- 틀\n```\nBlocked by: #882",
    ],
    [
      "after a code span that quotes a comment mark",
      "`<!--` 를 쓴다\nBlocked by: #882",
    ],
    [
      "after a comment mark mid-line that never closes",
      "메모 <!-- 예\n\n## Blocked by\n\n#882",
    ],
    [
      "as a line after an unpaired backtick and comment mark",
      "`foo <!-- x\nBlocked by: #882",
    ],
    ["after an empty comment that closes itself", "<!-->\nBlocked by: #882"],
    [
      "after a comment that ends right after it opens",
      "<!--->\nBlocked by: #882",
    ],
    ["after a fence line inside a comment", "<!--\n```\n-->\nBlocked by: #882"],
    ["after a comment that quotes a fence", "<!-- ```\n-->\nBlocked by: #882"],
    [
      "after an inline comment on the same line",
      "Blocked by: <!-- 메모 --> #882",
    ],
    ["after a closed HTML comment", "## Blocked by\n\n<!-- 예: #12 -->\n#882"],
    ["as a line after a closed code block", "```\n예시\n```\nBlocked by: #882"],
    ["after a closed code block", "## Blocked by\n\n~~~\n# 주석\n~~~\n\n#882"],
    [
      "after a code block a longer fence closes",
      "## Blocked by\n\n```\n# 주석\n`````\n\n#882",
    ],
    [
      "under a lower heading inside the section",
      "## Blocked by\n\n### 코드\n\n#882",
    ],
    [
      "after a code block whose comment line looks like a heading",
      "## Blocked by\n\n```sh\n# 먼저 할 일\n```\n\n#882",
    ],
  ])(
    "drops an issue whose Blocked by heading names an open issue %s",
    (_, body) => {
      const waiting = issue(883, { body })
      const open = [issue(882), issue(384), issue(968), waiting]
      expect(buildFrontier(open, NO_WORK).blocked).toEqual([waiting])
    }
  )

  it("marks an assigned issue with who has it", () => {
    const taken = issue(877, { assignees: ["caesiumy", "bot"] })
    expect(firstRow(buildFrontier([taken], NO_WORK)).clues).toEqual([
      "담당자 caesiumy, bot",
    ])
  })

  it("marks an issue a local branch is named after, with its commits ahead and worktree", () => {
    const work: LocalWork = {
      branches: [
        {
          name: "claude/font-apply-877",
          ahead: 2,
          worktree: "objective-driscoll-56248d",
        },
        { name: "backup/font-877-old", ahead: 0, worktree: null },
        { name: "claude/orphan-877", ahead: null, worktree: null },
        { name: "claude/happy-shaw-be0877", ahead: 5, worktree: null },
      ],
      commits: [],
    }
    expect(firstRow(buildFrontier([issue(877)], work)).clues).toEqual([
      "브랜치 claude/font-apply-877 (main 에 없는 커밋 2개, 워크트리 objective-driscoll-56248d)",
      "브랜치 backup/font-877-old (main 에 없는 커밋 0개)",
      "브랜치 claude/orphan-877 (main 과 비교 못 함)",
    ])
  })

  it("marks an issue a commit missing from origin/main names, counted per place", () => {
    const work: LocalWork = {
      branches: [],
      commits: [
        {
          subject: "fix: 첫 수정 (이슈 876)",
          place: { branch: "claude/quirky", worktree: "w1" },
        },
        {
          subject: "docs: 둘째 (#876)",
          place: { branch: "claude/quirky", worktree: "w1" },
        },
        {
          subject: "test: 셋째 876",
          place: { branch: null, worktree: "agent-abfc" },
        },
        {
          subject: "fix: 다른 이슈 (이슈 875)",
          place: { branch: "claude/quirky", worktree: "w1" },
        },
      ],
    }
    expect(firstRow(buildFrontier([issue(876)], work)).clues).toEqual([
      "커밋 2개 claude/quirky (워크트리 w1)",
      "커밋 1개 분리된 HEAD (워크트리 agent-abfc)",
    ])
  })
})

describe("formatFrontier", () => {
  it("lists free issues first, then the ones that may be taken with their clues", () => {
    const lines = formatFrontier({
      rows: [
        {
          issue: issue(877, { labels: ["ready-for-agent"] }),
          clues: ["담당자 caesiumy"],
        },
        {
          issue: issue(330, { labels: ["enhancement", "ready-for-human"] }),
          clues: [],
        },
      ],
      blocked: [issue(882), issue(883)],
    })
    expect(lines).toEqual([
      "열린 이슈 4개: 시작할 수 있는 것 2개, 열린 선행 이슈에 막혀 뺀 것 2개(#882, #883)",
      "",
      "번호  상태               라벨                          제목",
      "#330  시작 가능          enhancement, ready-for-human  이슈 330",
      "#877  진행 중일 수 있음  ready-for-agent               이슈 877",
      "        - 담당자 caesiumy",
    ])
  })

  it("says so in words when nothing is left to start", () => {
    expect(formatFrontier({ rows: [], blocked: [issue(882)] })).toEqual([
      "열린 이슈 1개: 시작할 수 있는 것 0개, 열린 선행 이슈에 막혀 뺀 것 1개(#882)",
      "",
      "막히지 않은 열린 이슈가 없다.",
    ])
  })
})

describe("checkComplete", () => {
  it("accepts a read that holds every open issue once", () => {
    expect(checkComplete([issue(1), issue(2)], 2)).toBeNull()
  })

  it("refuses a read with fewer issues than GitHub reported", () => {
    expect(checkComplete([issue(1)], 2)).toBe(
      "GitHub 이 열린 이슈 2개를 알렸는데 1건(서로 다른 이슈 1개)을 읽었다. " +
        "페이지를 읽는 사이 이슈가 바뀌었을 수 있으니 다시 돌린다."
    )
  })

  it("refuses a read where a repeat hides a missing issue", () => {
    expect(checkComplete([issue(1), issue(1)], 2)).toMatch(
      /2개를 알렸는데 2건\(서로 다른 이슈 1개\)을 읽었다/
    )
  })

  it("refuses a REST read, which has no count, only for a repeated issue", () => {
    expect(checkComplete([issue(1), issue(2)], null)).toBeNull()
    expect(checkComplete([issue(1), issue(1)], null)).toBe(
      "REST 로 읽은 2건에 같은 이슈가 겹쳤다(서로 다른 이슈 1개). " +
        "페이지를 읽는 사이 이슈가 바뀌었을 수 있으니 다시 돌린다."
    )
  })

  it("refuses a read that repeats an issue even when none is missing", () => {
    expect(checkComplete([issue(1), issue(2), issue(2)], 2)).toMatch(
      /2개를 알렸는데 3건\(서로 다른 이슈 2개\)을 읽었다/
    )
  })
})

describe("readRestIssues", () => {
  // One item of `gh api --paginate --slurp 'repos/{owner}/{repo}/issues?state=open'`
  // as GitHub's REST API returns it.
  function restItem(
    over: Record<string, object | string | number | null> = {}
  ) {
    return {
      number: 877,
      title: "글꼴 주소를 적용한다",
      body: null,
      labels: [{ name: "ready-for-agent" }],
      assignees: [{ login: "caesiumy" }],
      issue_dependencies_summary: { blocked_by: 1, total_blocked_by: 2 },
      ...over,
    }
  }

  it("reads the same fields as the GraphQL page, from every page", () => {
    const pages = [[restItem()], [restItem({ number: 878, assignees: [] })]]
    expect(readRestIssues(pages)).toEqual([
      {
        number: 877,
        title: "글꼴 주소를 적용한다",
        body: "",
        labels: ["ready-for-agent"],
        assignees: ["caesiumy"],
        openBlockers: 1,
      },
      {
        number: 878,
        title: "글꼴 주소를 적용한다",
        body: "",
        labels: ["ready-for-agent"],
        assignees: [],
        openBlockers: 1,
      },
    ])
  })

  it("leaves out pull requests, which the issues endpoint lists too", () => {
    expect(
      readRestIssues([[restItem({ pull_request: { url: "x" } })]])
    ).toEqual([])
  })

  it("reads a missing dependency summary as no blocker", () => {
    const item = restItem({ issue_dependencies_summary: null })
    expect(defined(readRestIssues([[item]])[0], "the issue").openBlockers).toBe(
      0
    )
  })

  it("throws when the response is not a list of pages", () => {
    expect(() => readRestIssues({ message: "Not Found" })).toThrow(/REST/)
  })
})
