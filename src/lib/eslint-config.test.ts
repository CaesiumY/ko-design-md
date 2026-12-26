import { ESLint } from "eslint"
import { describe, expect, it } from "vitest"

const eslint = new ESLint()

// The parser reads only files the TypeScript project holds, so the code is
// linted under the name of one that exists.
async function restricted(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath })
  return result.messages
    .filter(
      ({ ruleId }) => ruleId === "no-restricted-syntax" || ruleId === null
    )
    .map(({ message }) => message)
}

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
})
