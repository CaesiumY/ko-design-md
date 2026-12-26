import { ESLint } from "eslint"
import { describe, expect, it } from "vitest"

// With `CI=true` the parser takes a file it has not seen from disk, not from the
// code it is given, unless this option is on.
const eslint = new ESLint({
  overrideConfig: {
    languageOptions: {
      parserOptions: { disallowAutomaticSingleRunInference: true },
    },
  },
})

// The parser reads only files the TypeScript project holds, so the code is
// linted under the name of one that exists.
async function messagesOf(rule: string, code: string, filePath: string) {
  const results = await eslint.lintText(code, { filePath })
  return results
    .flatMap(({ messages }) => messages)
    .filter(({ ruleId }) => ruleId === rule || ruleId === null)
    .map(({ message }) => message)
}

const restricted = (code: string, filePath: string) =>
  messagesOf("no-restricted-syntax", code, filePath)

const IN_SRC = "src/lib/defined.ts"

describe("no-restricted-syntax", { timeout: 60_000 }, () => {
  it.each([IN_SRC, "scripts/audit-contrast-sweep.ts", "e2e/fixtures.ts"])(
    "refuses a direct listen on any free port in %s",
    async (filePath) => {
      const code =
        'server.listen(0)\nserver.listen(0, "127.0.0.1")\nserver.listen(80)\n'
      expect(await restricted(code, filePath)).toEqual([
        expect.stringContaining("serveOnLoopback"),
        expect.stringContaining("serveOnLoopback"),
      ])
    }
  )

  it.each([
    IN_SRC,
    "scripts/audit-contrast-sweep.ts",
    ".claude/skills/design-md/scripts/board-prep/inventory.test.ts",
  ])("refuses a link that needs Windows rights in %s", async (filePath) => {
    const code =
      'symlinkSync(a, b)\nsymlinkSync(a, b, "file")\nfs.symlinkSync(a, b)\nsymlinkSync(a, b, "junction")\nfs.symlinkSync(a, b, "junction")\n'
    expect(await restricted(code, filePath)).toEqual([
      expect.stringMatching(/"junction".*EPERM/s),
      expect.stringMatching(/"junction".*EPERM/s),
      expect.stringMatching(/"junction".*EPERM/s),
    ])
  })

  it("still refuses `unknown` in src", async () => {
    expect(await restricted("export type A = unknown\n", IN_SRC)).toEqual([
      expect.stringContaining("Use a concrete type"),
    ])
  })
})

describe("@typescript-eslint/no-deprecated", { timeout: 60_000 }, () => {
  it("refuses a deprecated name in src and says what replaces it", async () => {
    const code =
      "/** @deprecated Use CheckIcon */\nconst Check = 1\nexport const icon = Check\n"
    expect(
      await messagesOf("@typescript-eslint/no-deprecated", code, IN_SRC)
    ).toEqual([expect.stringContaining("Use CheckIcon")])
  })
})
