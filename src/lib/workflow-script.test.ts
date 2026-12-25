import { describe, expect, it } from "vitest"
import { WORKFLOW_TIERS } from "./workflow-tiers"
import {
  agentTypeProblems,
  brandNames,
  checkWorkflowScript,
  unnamedWorkflowCalls,
  workflowNamesIn,
  workflowScriptName,
} from "./workflow-script"

const TIER_BLOCK = `const TIER = ${JSON.stringify(WORKFLOW_TIERS, null, 2)}`

const script = (
  body: string,
  phases = "[{ title: '뽑기', model: 'sonnet' }]"
) =>
  `export const meta = {
  name: 'sample',
  description: 'x',
  phases: ${phases},
}
${TIER_BLOCK}
${body}`

const GOOD = script(
  "const r = await parallel(args.angles.map((a) => () => agent('opus 라는 낱말이 든 프롬프트 ' + a, { label: a, phase: '뽑기', ...TIER.read })))\nreturn r"
)

const problems = (source: string) =>
  checkWorkflowScript(source, {
    tiers: WORKFLOW_TIERS,
    brands: ["toss", "토스"],
  })

describe("checkWorkflowScript", () => {
  it("passes a script that takes every model from the tier constant", () => {
    expect(problems(GOOD)).toEqual([])
  })

  it("reads meta.name", () => {
    expect(workflowScriptName(GOOD)).toBe("sample")
  })

  it("catches an agent call that writes its model as a literal", () => {
    const bad = GOOD.replace(
      "...TIER.read",
      "model: 'sonnet', effort: 'medium'"
    )
    expect(problems(bad).join("\n")).toMatch(/TIER/)
  })

  it("catches a model name written outside the tier constant and meta", () => {
    const bad = GOOD.replace("return r", "const fallback = 'opus'\nreturn r")
    expect(problems(bad).join("\n")).toMatch(/opus/)
  })

  it("catches a tier constant that differs from the shared table", () => {
    const bad = GOOD.replace('"effort": "high"', '"effort": "max"')
    expect(problems(bad).join("\n")).toMatch(/tier constant/i)
  })

  it.each([
    [
      "a spread inside a tier",
      '"effort": "low"\n',
      '"effort": "low",\n    ...{ "model": "opus", "effort": "max" }\n',
    ],
    [
      "a spread at the top of the table",
      "const TIER = {",
      'const TIER = {\n  ...{ "probe": { "model": "opus", "effort": "high" } },',
    ],
  ])("catches a tier constant with %s", (_what, from, to) => {
    const bad = GOOD.replace(from, to)
    expect(bad).not.toBe(GOOD)
    expect(problems(bad).join("\n")).toMatch(/not written out/)
  })

  it("catches a spread in meta, which the runtime does not take", () => {
    const bad = script(
      "phase('뽑기')\nreturn await agent('x', { phase: '뽑기', ...TIER.read })",
      "[...[{ title: '뽑기', model: 'sonnet' }]]"
    )
    expect(problems(bad)).toEqual([
      expect.stringMatching(/^meta is not a plain literal/),
    ])
  })

  it("names a phase entry that is not an object as one with no model", () => {
    const bad = script(
      "phase('뽑기')\nreturn await agent('x', { phase: '뽑기', ...TIER.read })",
      "[{ title: '뽑기', model: 'sonnet' }, '뽑기']"
    )
    expect(problems(bad).join("\n")).toMatch(/has no model/)
  })

  it.each([
    [
      "meta without export",
      (s: string) => s.replace("export const meta", "const meta"),
    ],
    [
      "meta after another statement",
      (s: string) =>
        "const x = 1\n" + s.replace("export const meta", "const meta"),
    ],
  ])("catches %s", (_what, edit) => {
    expect(problems(edit(GOOD))).toEqual([
      "the script does not open with `export const meta = { … }`",
    ])
  })

  it.each([
    ["an interpolated description", "description: `x ${1}`,"],
    ["a name in meta", "description: args.x,"],
  ])("catches meta with %s", (_what, line) => {
    const bad = GOOD.replace("description: 'x',", line)
    expect(problems(bad)).toEqual([
      expect.stringMatching(/^meta is not a plain literal/),
    ])
  })

  it("passes meta written with a template that has no `${…}`", () => {
    const ok = GOOD.replace("description: 'x',", "description: `x`,")
    expect(problems(ok)).toEqual([])
  })

  it("catches a phase whose model is not the model its agents get", () => {
    const bad = GOOD.replace("model: 'sonnet' }]", "model: 'opus' }]")
    expect(problems(bad).join("\n")).toMatch(/뽑기/)
  })

  it("catches a phase entry with no model", () => {
    const bad = script(
      "await agent('x', { phase: '뽑기', ...TIER.read })",
      "[{ title: '뽑기' }]"
    )
    expect(problems(bad).join("\n")).toMatch(/뽑기/)
  })

  it("catches an agent call outside any meta phase", () => {
    const bad = GOOD.replace("phase: '뽑기'", "phase: '없는 단계'")
    expect(problems(bad).join("\n")).toMatch(/없는 단계/)
  })

  it("catches a work list written into the script", () => {
    const bad = GOOD.replace("args.angles.map", "['a', 'b'].map")
    expect(problems(bad).join("\n")).toMatch(/args/)
    const all = GOOD.replace(
      "parallel(args.angles.map((a) => () =>",
      "Promise.all(['a', 'b'].map((a) =>"
    )
    expect(problems(all).join("\n")).toMatch(/Promise\.all/)
  })

  it.each([
    [
      "Promise.allSettled",
      "const r = await Promise.allSettled(['a', 'b'].map((a) => agent(a, { phase: '뽑기', ...TIER.read })))\nreturn r",
    ],
    [
      "a bare map",
      "const r = ['a', 'b'].map((a) => agent(a, { phase: '뽑기', ...TIER.read }))\nreturn r",
    ],
    [
      "a map inside a pipeline stage",
      "phase('뽑기')\nreturn await pipeline(args.screens, (s) => ['색', '글자'].map((k) => agent(s + k, { label: k, phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a map inside a helper",
      "const ANGLES = ['색', '글자']\nconst run = () => ANGLES.map((k) => agent(k, { label: k, phase: '뽑기', ...TIER.read }))\nreturn await run()",
    ],
    [
      "a list joined onto one from args",
      "return await parallel(args.angles.concat(['색', '글자']).map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a let given another list",
      "let list = args.angles\nlist = ['색', '글자']\nreturn await parallel(list.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a name from args inside a function shadowing a fixed list",
      "const ANGLES = ['색', '글자']\nconst f = () => { const ANGLES = args.a; return ANGLES }\nreturn await parallel(ANGLES.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a word pushed onto a name from args",
      "const list = args.angles\nlist.push('색')\nreturn await parallel(list.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "an item of a destructured list replaced",
      "const { angles } = args\nangles[0] = '색'\nreturn await parallel(angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a written list mapped onto a named callback",
      "const run = (s) => agent(s, { phase: '뽑기', ...TIER.read })\nconst outs = ['색', '글자'].map(run)\nreturn [await outs[0], await outs[1]]",
    ],
    [
      "a written list mapped onto a named function",
      "function run(s) { return agent(s, { phase: '뽑기', ...TIER.read }) }\nconst outs = ['색', '글자'].map(run)\nreturn [await outs[0], await outs[1]]",
    ],
    [
      "agents made a fixed number of times",
      "const rs = Array.from({ length: 5 }, () => agent('a', { phase: '뽑기', ...TIER.read }))\nreturn await rs[0]",
    ],
    [
      "a written list filtered through agents",
      "return ['색', '글자'].filter((x) => agent(x, { phase: '뽑기', ...TIER.read }))",
    ],
    [
      "a written list as a destructuring default",
      "const { a = ['색', '글자'] } = args\nreturn await parallel(a.map((x) => () => agent(x, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a bracketed callback over a written list",
      "return ['색', '글자'].map(((x) => agent(x, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a callback picked by ?: over a written list",
      "const f = args.on ? (x) => agent(x, { phase: '뽑기', ...TIER.read }) : null\nreturn ['색', '글자'].map(f)",
    ],
    [
      "a defaulted name mapped straight onto agents",
      "const { a = ['색', '글자'] } = args\nreturn a.map((x) => agent(x, { phase: '뽑기', ...TIER.read }))",
    ],
    [
      "args given another list",
      "args.angles = ['색', '글자']\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a word pushed onto args",
      "args.angles.push('색')\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "args filled by Object.assign",
      "Object.assign(args, { angles: args.angles ?? ['색', '글자'] })\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a list from args filled by Object.assign",
      "Object.assign(args.angles, ['색', '글자'])\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "args set by Reflect.set",
      "Reflect.set(args, 'angles', ['색', '글자'])\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "args given a property by Object.defineProperty",
      "Object.defineProperty(args, 'angles', { value: ['색'] })\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "args counted up by ++",
      "args.n++\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "args counted down by a leading --",
      "--args.n\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "args filled by an optional Object.assign",
      "Object?.assign(args, { angles: ['색'] })\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a split string",
      "return '색 글자'.split(' ').map((k) => agent(k, { phase: '뽑기', ...TIER.read }))",
    ],
    [
      "a list of objects",
      "return [{ a: '색' }, { a: '글자' }].map((k) => agent(k.a, { phase: '뽑기', ...TIER.read }))",
    ],
  ])("catches a work list written into the script under %s", (_what, body) => {
    expect(problems(script(body)).join("\n")).toMatch(/args/)
  })

  it.each([
    [
      "a map over items inside a callback",
      "const r = await parallel(args.groups.flatMap((g) => g.items.map((x) => () => agent(x, { phase: '뽑기', ...TIER.read }))))\nreturn r",
    ],
    [
      "a map over parts of an item from args",
      "return await parallel(args.screens.flatMap((s) => s.parts.map((p) => () => agent(p, { phase: '뽑기', ...TIER.read }))))",
    ],
    [
      "a pipeline stage over its own item",
      "return await pipeline(args.screens, (s) => s.parts.map((p) => agent(p, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "prompt lines joined from a list",
      "const P = ['1. 그림을 연다', '2. 답을 쓴다'].join('\\n')\nreturn await parallel(args.angles.map((a) => () => agent(P + a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a nullable schema type",
      "const RET = { type: 'object', properties: { code: { type: ['string', 'null'] } } }\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read, schema: RET })))",
    ],
    [
      "a helper passed by name",
      "const run = (s) => s.parts.map((p) => agent(p, { phase: '뽑기', ...TIER.read }))\nreturn await parallel(args.screens.map((s) => () => run(s)))",
    ],
    [
      "a schema with required fields",
      "const RET = { type: 'object', properties: { code: { type: 'string', enum: ['a', 'b'] } }, required: ['code'] }\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read, schema: RET })))",
    ],
    [
      "args read by Object.keys and copied by Array.from",
      "const keys = Object.keys(args.angles)\nconst copy = Array.from(args.angles, (a) => a)\nconst r = await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))\nreturn [keys, copy, r]",
    ],
    [
      "an agent's result handed to list methods",
      "const out = []\nout.push(await agent('a', { phase: '뽑기', ...TIER.read }))\nreturn Object.entries(await agent('b', { phase: '뽑기', ...TIER.read })).concat(out)",
    ],
    [
      "agents made as many times as args says",
      "return await Promise.all(Array.from({ length: args.n }, () => agent('a', { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "entries of an object from args",
      "return await parallel(Object.entries(args.screens).map(([k, v]) => () => agent(k + v, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a map over results with no agent call",
      "const r = await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))\nreturn r.map((x) => x.code)",
    ],
    [
      "Promise.race over a list from args",
      "return await Promise.race(args.angles.map((a) => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a list destructured from args",
      "const { angles } = args\nreturn await parallel(angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
  ])("lets %s through", (_what, body) => {
    expect(problems(script(body))).toEqual([])
  })

  it.each([
    [
      "a shorthand model",
      "const model = TIER.deep.model\n",
      "...TIER.read, model",
    ],
    ["a spread object", "", "...TIER.read, ...{ effort: 'max' }"],
    [
      "a spread that is not a tier",
      "const common = { label: 'x' }\n",
      "...TIER.read, ...common",
    ],
    ["a computed key", "", "...TIER.read, ['effort']: 'max'"],
  ])("catches %s in agent options", (_what, before, opts) => {
    const bad = GOOD.replace("const r =", before + "const r =").replace(
      "...TIER.read",
      opts
    )
    expect(problems(bad)).not.toEqual([])
  })

  it("catches an agent call that spreads two tiers", () => {
    const bad = GOOD.replace("...TIER.read", "...TIER.read, ...TIER.deep")
    expect(problems(bad).join("\n")).toMatch(/more than one tier/)
  })

  it("takes a list from args kept under another name", () => {
    const ok = GOOD.replace(
      "const r = await parallel(args.angles.map(",
      "const list = args.angles\nconst r = await parallel(list.map("
    )
    expect(problems(ok)).toEqual([])
  })

  it.each([
    [
      "for (const a of args.angles) { await agent(a, { phase: '뽑기', ...TIER.read }) }",
    ],
    ["let i = 0\nwhile (i < 2) { i++ }"],
    ["let i = 0\ndo { i++ } while (i < 2)"],
  ])("catches a loop: %s", (body) => {
    expect(problems(script(body)).join("\n")).toMatch(/loop/i)
  })

  it.each([
    ["a brand name", "toss"],
    ["a Korean brand name", "토스"],
    ["a drive-letter path", "C:/repo/x"],
    ["a home directory", "/Users/me/x"],
    ["a Git Bash drive path", "/c/repo/x"],
    ["a backslash path separator", "cache\\\\x"],
    ["a doubled backslash", "cache\\\\\\\\x"],
    ["a path from the root", "/workspaces/repo/x"],
    ["a temp path", "/tmp/x/board-prep"],
    ["a path from home", "~/.claude/cache/x"],
    ["a UNC path with slashes", "//server/share/x"],
    ["a UNC path in quotes", '경로는 "//server/share/x" 다'],
    ["a path in code marks", "경로는 `/tmp/x/y` 다"],
    ["a path after a colon", "경로:/tmp/x/y"],
    ["a path in a string joined to a string", "' + '/tmp/x/y"],
    ["a lone backslash before a letter", "board-prep\\env-check"],
    ["a lone backslash after a placeholder", "${D}\\probe.png"],
  ])("catches %s", (_what, text) => {
    const bad = GOOD.replace("opus 라는 낱말이", text + " 낱말이")
    expect(problems(bad)).not.toEqual([])
  })

  it.each([
    ["a file right under home", "~/notes.md", /absolute path/],
    ["a path from $HOME", "$HOME/x/y.json", /home variable/],
    ["a path from ${HOME}", "${HOME}/x", /home variable/],
    ["a path from %UserProfile%", "%UserProfile%/x", /home variable/],
    ["a path from %homepath%", "%homepath%/x", /home variable/],
    ["a path from $env:USERPROFILE", "$env:USERPROFILE/x", /home variable/],
    ["a path from $USERPROFILE", "$USERPROFILE/x/y.json", /home variable/],
    ["a path from $env:HOMEPATH", "$env:HOMEPATH/x/y.json", /home variable/],
    ["a path from ${env:USERPROFILE}", "${env:USERPROFILE}/x", /home variable/],
    ["a drive from %HOMEDRIVE%", "%HOMEDRIVE%/x", /home variable/],
    ["a path from $Env:HOME", "$Env:HOME/x", /home variable/],
  ])("catches %s by its rule", (_what, text, rule) => {
    const bad = GOOD.replace("opus 라는 낱말이", text + " 낱말이")
    expect(problems(bad).join("\n")).toMatch(rule)
  })

  it("lets a template's ${home}, a name in the script, through", () => {
    const ok = script(
      "const home = args.home\nreturn await agent(`${home} 을 연다`, { phase: '뽑기', ...TIER.read })"
    )
    expect(problems(ok)).toEqual([])
  })

  it("does not take a brand slug inside a longer word for the brand", () => {
    const ok = GOOD.replace("opus 라는 낱말이", "tossing 낱말이")
    expect(problems(ok)).toEqual([])
  })

  it("takes a Korean name with a particle but not inside a longer word", () => {
    const check = (text: string) =>
      checkWorkflowScript(GOOD.replace("opus 라는 낱말이", text), {
        tiers: WORKFLOW_TIERS,
        brands: ["라인"],
      })
    expect(check("라인의 화면")).not.toEqual([])
    expect(check("가이드라인 문서")).toEqual([])
    expect(check("라인업 화면")).toEqual([])
    expect(check("라인에서 쓰는")).not.toEqual([])
    expect(check("라인처럼")).not.toEqual([])
    expect(check("라인 높이")).toEqual([])
    expect(
      checkWorkflowScript(
        GOOD.replace("opus 라는 낱말이", "그림이 500 KB 를 넘으면"),
        { tiers: WORKFLOW_TIERS, brands: ["KB"] }
      )
    ).toEqual([])
    expect(
      checkWorkflowScript(GOOD.replace("opus 라는 낱말이", "리디렉트로 닿은"), {
        tiers: WORKFLOW_TIERS,
        brands: ["리디"],
      })
    ).toEqual([])
    expect(problems(GOOD.replace("opus 라는 낱말이", "토스트 낱말이"))).toEqual(
      []
    )
    expect(
      problems(GOOD.replace("opus 라는 낱말이", "토스뱅크 낱말이"))
    ).not.toEqual([])
  })

  it.each([
    ["a line break escape", "첫 줄\\n둘째 줄"],
    ["an escaped quote", '그 \\"낱말\\"'],
    ["a path under the cache dir", "${D}/probe.png 와 board-prep/env-check"],
    ["a URL", "https://example.com/a/b"],
    ["a URL with a short host", "https://a/b"],
    ["a doubled slash after a value", "${D}//x/y"],
    ["a slash command", "온보딩 스킬(/design-md)"],
    ["a word starting with HOME", "$HOMEPAGE 값"],
    ["a variable named past HOMEDRIVE", "$env:HOMEDRIVE_X 값"],
    ["a variable named past USERPROFILE", "$USERPROFILES 값"],
    ["a tilde between numbers", "3~5개"],
    ["a path joined after a value", "' + args.dir + '/board-prep/env-check"],
  ])("lets %s through the path rules", (_what, text) => {
    const ok = GOOD.replace("opus 라는 낱말이", text + " 낱말이")
    expect(problems(ok)).toEqual([])
  })

  it("lets a regex literal and string escapes through", () => {
    const ok = GOOD.replace(
      "return r",
      "const words = String(r).split(/\\s+/)\nconst d = /\\d{4}/.test('a\\r\\nb')\nreturn [words, d]"
    )
    expect(problems(ok)).toEqual([])
  })

  it("catches agents run over a written list through a helper", () => {
    const bad = script(
      "function review(d) { return agent(d, { phase: '뽑기', ...TIER.read }) }\n" +
        "const out = await Promise.all(args.angles.map((a) => a))\n" +
        "const more = ['a', 'b'].map((d) => review(d))\nreturn [out, more]"
    )
    expect(problems(bad).join("\n")).toMatch(
      /\.map\(\) runs agents over a list/
    )
  })

  it.each([
    ["in place", "['a', 'b'].map((d) => h1(d))"],
    ["by name", "['a', 'b'].map(h1)"],
  ])("follows helpers three names deep from a callback %s", (_how, call) => {
    const helpers =
      "function h1(d) { return h2(d) }\nfunction h2(d) { return h3(d) }\n" +
      "function h3(d) { return agent(d, { phase: '뽑기', ...TIER.read }) }\n"
    expect(
      problems(script(helpers + `const out = ${call}\nreturn out`)).join("\n")
    ).toMatch(/runs agents over a list/)
  })

  it("passes past three names, which review sees", () => {
    const helpers =
      "function h1(d) { return h2(d) }\nfunction h2(d) { return h3(d) }\n" +
      "function h3(d) { return h4(d) }\n" +
      "function h4(d) { return agent(d, { phase: '뽑기', ...TIER.read }) }\n"
    const found = problems(
      script(helpers + "const out = ['a', 'b'].map(h1)\nreturn out")
    )
    expect(found.join("\n")).not.toMatch(/runs agents over a list/)
  })

  it("reads meta from the export and names a later meta as shadowing", () => {
    const ok = GOOD.replace(
      "return r",
      "const f = () => { const meta = 1 }\nreturn r"
    )
    expect(problems(ok)).toEqual([
      expect.stringMatching(/"meta" declared again inside the script/),
    ])
  })

  it("catches an export that opens with another name before meta", () => {
    const bad = GOOD.replace(
      "export const meta = {",
      "export const other = 1, meta = {"
    )
    expect(problems(bad)).toEqual([
      "the script does not open with `export const meta = { … }`",
    ])
  })

  it.each([
    [
      "an object's arrow called in place",
      "const h = { run: (x) => agent(x, { phase: '뽑기', ...TIER.read }) }\nconst ps = ['a', 'b'].map((x) => h.run(x))\nreturn ps",
    ],
    [
      "an object's arrow passed by name",
      "const h = { run: (x) => agent(x, { phase: '뽑기', ...TIER.read }) }\nconst ps = ['a', 'b'].map(h.run)\nreturn ps",
    ],
    [
      "an object's shorthand method",
      "const h = { run(x) { return agent(x, { phase: '뽑기', ...TIER.read }) } }\nconst ps = ['a', 'b'].map((x) => h.run(x))\nreturn ps",
    ],
  ])("catches agents over a written list through %s", (_what, body) => {
    expect(problems(script(body)).join("\n")).toMatch(/runs agents over a list/)
  })

  it("catches a name declared twice, which hides which one a callback means", () => {
    const body =
      "function f() { const run = (x) => agent(x, { phase: '뽑기', ...TIER.read }); return ['a', 'b'].map(run) }\n" +
      "function g() { const run = (x) => x; return run }\nreturn [f(), g()]"
    expect(problems(script(body)).join("\n")).toMatch(
      /lines \d+, \d+: "run" declared more than once/
    )
  })

  it("catches agents over a written list through a shorthand member", () => {
    const body = `const run = (x) => agent(x, { phase: '뽑기', ...TIER.read })\nconst h = { run }\nconst ps = ['a', 'b'].map(h.run)\nreturn ps`
    expect(problems(script(body)).join("\n")).toMatch(/runs agents over a list/)
  })

  it("lets catch names and destructured names repeat across functions", () => {
    const ok = script(
      "function f() { try { return 1 } catch (e) { return 0 } }\n" +
        "function g() { try { return 1 } catch (e) { return 0 } }\n" +
        "function p(o) { const { a } = o; return a }\nfunction q(o) { const { a } = o; return a }\n" +
        "const r = await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))\n" +
        "return [f(), g(), p({}), q({}), r]"
    )
    expect(problems(ok)).toEqual([])
  })

  it.each([
    [
      "meta.name",
      (s: string) =>
        s.replace("name: 'sample',", "name: 'sample',\n  name: 'other',"),
    ],
    [
      "meta.phases",
      (s: string) =>
        s.replace(
          "description: 'x',",
          "description: 'x',\n  phases: [{ title: '뽑기', model: 'opus' }],"
        ),
    ],
    [
      "an agent option",
      (s: string) =>
        s.replace(
          "phase: '뽑기', ...TIER.read",
          "phase: '뽑기', ...TIER.read, phase: '다른'"
        ),
    ],
    [
      "a tier",
      (s: string) => s.replace('"probe": {', '"probe": { "model": "opus",'),
    ],
  ])(
    "catches a key written twice in %s, where JS keeps the last",
    (_what, edit) => {
      const bad = edit(GOOD)
      expect(bad).not.toBe(GOOD)
      expect(problems(bad).join("\n")).toMatch(/written twice/)
    }
  )

  it("passes the same key at different depths and a getter with its setter", () => {
    const ok = GOOD.replace(
      "return r",
      "const RET = { type: 'object', properties: { type: { type: 'string' } } }\n" +
        "const box = { get v() { return 1 }, set v(x) {} }\nreturn [r, RET, box]"
    )
    expect(problems(ok)).toEqual([])
  })

  it("passes a list from args declared below the function that uses it", () => {
    const ok = script(
      "function go() { return parallel(list.map((i) => () => agent(i, { phase: '뽑기', ...TIER.read }))) }\n" +
        "const list = args.angles\nreturn await go()"
    )
    expect(problems(ok)).toEqual([])
  })

  it.each([
    ["eval", `await eval('agent("x", { phase: "뽑기", model: "op" + "us" })')`],
    ["new Function", `new Function("a", 'return a("x")')(1)`],
    ["Function called bare", `Function('return 1')()`],
    [
      "a constructor",
      `const F = (async () => {}).constructor\nawait new F('return 1')()`,
    ],
    [
      "a constructor by key",
      `const F = (() => {})["constructor"]\nF('return 1')()`,
    ],
    ["dynamic import", `await import("node:fs")`],
    ["globalThis.eval", `globalThis.eval("1")`],
    ["globalThis by key", `globalThis["eval"]("1")`],
    ["globalThis.Function", `globalThis.Function("return 1")()`],
    [
      "a destructured constructor",
      `const { constructor: C } = () => {}\nC("return 1")()`,
    ],
  ])("catches code built from a string through %s", (_what, extra) => {
    const bad = GOOD.replace("return r", `${extra}\nreturn r`)
    expect(bad).not.toBe(GOOD)
    expect(problems(bad).join("\n")).toMatch(/runs code built from a string/)
  })

  it("passes eval and constructor as keys and in prose", () => {
    const ok = GOOD.replace(
      "return r",
      "const notes = { eval: 1, constructor: 2, Function: 3, run() { return 1 } }\nconst said = 'eval(x) and new Function'\nconst m = { eval() { return 1 } }\nreturn [r, notes, said, notes.eval, m]"
    )
    expect(problems(ok)).toEqual([])
  })

  it.each([
    [
      "an if block",
      `if (args.angles) {\n  const L = ['a', 'b']\n  L.forEach((x) => agent(x, { phase: '뽑기', ...TIER.read }))\n}`,
    ],
    [
      "a try block",
      `try {\n  const L = ['a', 'b']\n  L.forEach((x) => agent(x, { phase: '뽑기', ...TIER.read }))\n} catch (e) {}`,
    ],
    [
      "a bare block",
      `{\n  const L = ['a', 'b']\n  L.forEach((x) => agent(x, { phase: '뽑기', ...TIER.read }))\n}`,
    ],
  ])(
    "catches a written list declared in %s outside functions",
    (_what, extra) => {
      const bad = GOOD.replace("return r", `${extra}\nreturn r`)
      expect(bad).not.toBe(GOOD)
      expect(problems(bad).join("\n")).toMatch(
        /runs agents over a list not taken from args/
      )
    }
  )

  it("passes a list from args declared in a block outside functions", () => {
    const ok = GOOD.replace(
      "return r",
      `try {\n  const L = args.angles\n  L.forEach((x) => agent(x, { phase: '뽑기', ...TIER.read }))\n} catch (e) {}\nreturn r`
    )
    expect(problems(ok)).toEqual([])
  })

  it("catches one name given args in one block and a written list in another", () => {
    const bad = GOOD.replace(
      "return r",
      `if (args.angles) {\n  const L = args.angles\n} else {\n  const L = ['a']\n  L.forEach((x) => agent(x, { phase: '뽑기', ...TIER.read }))\n}\nreturn r`
    )
    expect(problems(bad).join("\n")).toMatch(/"L" declared more than once/)
  })

  it("catches one destructured name from args in one block and a written list in another", () => {
    const bad = GOOD.replace(
      "return r",
      `if (args.angles) {\n  const { L } = args\n} else {\n  const [L] = [['a']]\n  L.forEach((x) => agent(x, { phase: '뽑기', ...TIER.read }))\n}\nreturn r`
    )
    expect(problems(bad).join("\n")).toMatch(/"L" declared more than once/)
  })

  it.each([["??"], ["||"]])(
    "passes a list from args with an empty default after %s",
    (op) => {
      const ok = script(
        `const items = args.angles ${op} []\nconst r = await parallel(items.map((i) => () => agent(i, { phase: '뽑기', ...TIER.read })))\nreturn r`
      )
      expect(problems(ok)).toEqual([])
    }
  )

  it.each([
    ["a written default", "args.angles ?? ['a']"],
    ["items added after the default", "(args.angles ?? []).concat(['x'])"],
    ["the empty list on the left", "[] ?? args.angles"],
  ])("catches a list from args with %s", (_what, list) => {
    const bad = script(
      `const items = ${list}\nconst r = await parallel(items.map((i) => () => agent(i, { phase: '뽑기', ...TIER.read })))\nreturn r`
    )
    expect(problems(bad).join("\n")).toMatch(
      /parallel\(\) fans out over a list not taken from args/
    )
  })

  it.each([
    [
      "a model off the tier table",
      "{ title: '검토', model: 'gpt-5' }",
      /"검토" has no agent\(\) using it/,
    ],
    [
      "a tier model",
      "{ title: '검토', model: 'opus' }",
      /"검토" has no agent\(\) using it/,
    ],
  ])(
    "catches a meta phase with %s that no agent uses",
    (_what, extra, message) => {
      const bad = script(
        "const r = await parallel(args.angles.map((i) => () => agent(i, { phase: '뽑기', ...TIER.read })))\nreturn r",
        `[{ title: '뽑기', model: 'sonnet' }, ${extra}]`
      )
      expect(problems(bad).join("\n")).toMatch(message)
    }
  )

  it("catches a meta phase whose model is not on the tier table", () => {
    const bad = script(
      "const r = await parallel(args.angles.map((i) => () => agent(i, { phase: '뽑기', ...TIER.read })))\nreturn r",
      "[{ title: '뽑기', model: 'gpt-5' }]"
    )
    expect(problems(bad).join("\n")).toMatch(
      /shows gpt-5 but its agent gets TIER\.read/
    )
  })

  it("passes a destructured list from args with an empty default", () => {
    const ok = script(
      "const { angles = [] } = args\nconst r = await parallel(angles.map((i) => () => agent(i, { phase: '뽑기', ...TIER.read })))\nreturn r"
    )
    expect(problems(ok)).toEqual([])
  })

  it("catches a destructured list from args with a written default", () => {
    const bad = script(
      "const { angles = ['a'] } = args\nconst r = await parallel(angles.map((i) => () => agent(i, { phase: '뽑기', ...TIER.read })))\nreturn r"
    )
    expect(problems(bad).join("\n")).toMatch(
      /fans out over a list not taken from args/
    )
  })

  it("catches a meta phase title written twice", () => {
    const bad = script(
      "const r = await parallel(args.angles.map((i) => () => agent(i, { phase: '뽑기', ...TIER.read })))\nreturn r",
      "[{ title: '뽑기', model: 'sonnet' }, { title: '뽑기', model: 'opus' }]"
    )
    expect(problems(bad).join("\n")).toMatch(
      /meta phase "뽑기" appears more than once/
    )
  })

  it.each([
    [
      "a tier that is not on the table",
      "agent(i, { phase: '뽑기', ...TIER.nope })",
    ],
    ["no options", "agent(i)"],
    ["a phase by name and no tier", "agent(i, { phase: P })"],
  ])("does not call a phase unused when its agent has %s", (_what, call) => {
    const bad = script(
      `const r = await parallel(args.angles.map((i) => () => ${call}))\nreturn r`
    )
    expect(problems(bad).join("\n")).not.toMatch(/has no agent\(\) using it/)
    expect(problems(bad)).not.toEqual([])
  })

  it.each(["??", "||"])(
    "passes the entries of an args object that falls back to {} with %s",
    (op) => {
      const ok = script(
        `return await parallel(Object.entries(args.revise ${op} {}).map(([n]) => () => agent(n, { phase: '뽑기', ...TIER.read })))`
      )
      expect(problems(ok)).toEqual([])
    }
  )

  it("catches the entries of a written object given as the fallback", () => {
    const bad = script(
      "return await parallel(Object.entries(args.revise ?? { a: 1 }).map(([n]) => () => agent(n, { phase: '뽑기', ...TIER.read })))"
    )
    expect(problems(bad).join("\n")).toMatch(
      /fans out over a list not taken from args/
    )
  })

  it("passes a fan-out over a list held by a callback's parameter", () => {
    const ok = script(
      "const r = await pipeline(args.angles, async (d) => Promise.all(d.parts.map((p) => agent(p, { phase: '뽑기', ...TIER.read }))))\nreturn r"
    )
    expect(problems(ok)).toEqual([])
  })

  it("catches a fan-out over a list written inside a function", () => {
    const bad = script(
      "const r = await pipeline(args.angles, async (d) => { const parts = ['a', 'b']; return Promise.all(parts.map((p) => agent(p, { phase: '뽑기', ...TIER.read }))) })\nreturn r"
    )
    expect(problems(bad).join("\n")).toMatch(
      /Promise\.all\(\) fans out over a list not taken from args/
    )
  })

  it("lets callbacks reuse a parameter name", () => {
    const ok = script(
      "const a1 = args.angles.map((a) => a)\nconst a2 = args.angles.map((a) => a)\n" +
        "return await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))"
    )
    expect(problems(ok)).toEqual([])
  })

  it("lets a helper that calls itself through without looping", () => {
    const ok = script(
      "function walk(d) { return d ? walk(d - 1) : 0 }\n" +
        "const r = args.angles.map((a) => walk(a))\n" +
        "return await agent('x ' + r, { phase: '뽑기', ...TIER.read })"
    )
    expect(problems(ok)).toEqual([])
  })

  it("catches a script with no agent call", () => {
    expect(problems(script("return 1")).join("\n")).toMatch(/agent/)
  })
})

describe("checkWorkflowScript on tiers handed around", () => {
  it.each([
    [
      "a tier table changed in the body",
      "TIER.read = TIER.deep\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a tier table copied under another name",
      "const T = TIER\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...T.read })))",
    ],
    [
      "agent reached through globalThis",
      "return await parallel(args.angles.map((a) => () => globalThis.agent(a, { phase: '뽑기', ...TIER.deep })))",
    ],
    [
      "agent reached by a string key",
      "return await parallel(args.angles.map((a) => () => this['agent'](a, { phase: '뽑기', ...TIER.deep })))",
    ],
    [
      "agent called under another name",
      "const run = agent\nreturn await parallel(args.angles.map((a) => () => run(a, { phase: '뽑기', ...TIER.deep })))",
    ],
  ])("catches %s", (_what, body) => {
    expect(problems(script(body)).join("\n")).toMatch(
      /TIER used|agent used|agent reached/
    )
  })
})

describe("checkWorkflowScript on broken syntax", () => {
  it.each([
    ["an unclosed call", "phase('뽑기'\nreturn 1"],
    ["a stray brace", "const RET = {{\nreturn RET"],
    [
      "await in a plain arrow",
      "return args.angles.map((a) => await agent(a, { phase: '뽑기', ...TIER.read }))",
    ],
    ["a break outside a loop", "break\nreturn 1"],
    ["an unclosed template at the end", "return `a"],
  ])("catches %s", (_what, body) => {
    expect(problems(script(body)).join("\n")).toMatch(/syntax error/)
  })

  it("names the line of the error", () => {
    const source = script("const RET = {{\nreturn RET")
    const at = source.split("\n").indexOf("const RET = {{") + 1
    expect(problems(source)[0]).toMatch(new RegExp(`^line ${at}: syntax error`))
  })

  it("keeps an error at the end on a line of the script", () => {
    const source = script("return `a")
    const last = source.split("\n").length
    expect(problems(source)[0]).toMatch(new RegExp(`^line ${last}: `))
  })
})

describe("checkWorkflowScript on names hidden inside functions", () => {
  it.each([
    [
      "a parameter named args",
      "const run = (args) => parallel(args.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))\nreturn await run(['색', '글자'])",
    ],
    [
      "a local args",
      "const run = () => { const args = ['색', '글자']; return parallel(args.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read }))) }\nreturn await run()",
    ],
    [
      "a local list hiding a top-level name from args",
      "const items = args.items\nconst run = () => { const items = ['색', '글자']; return Promise.all(items.map((a) => agent(a, { phase: '뽑기', ...TIER.read }))) }\nreturn await run()",
    ],
    [
      "a top-level const named args",
      "const args = { angles: ['색', '글자'] }\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a top-level function named args",
      "function args() {}\nreturn await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))",
    ],
    [
      "a catch variable named args",
      "try { return await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read }))) } catch (args) { return args }",
    ],
  ])("catches %s", (_what, body) => {
    expect(problems(script(body)).join("\n")).toMatch(/declared again/)
  })

  it("catches a var, which hoists out of its block", () => {
    const body =
      "if (args.on) { var list = ['색', '글자'] }\nreturn list.map((a) => agent(a, { phase: '뽑기', ...TIER.read }))"
    expect(problems(script(body)).join("\n")).toMatch(/var declares/)
  })

  it("passes a tier table written in another order", () => {
    const reversed = Object.fromEntries(
      Object.entries(WORKFLOW_TIERS)
        .reverse()
        .map(([k, v]) => [k, { effort: v.effort, model: v.model }])
    )
    const body =
      "return await parallel(args.angles.map((a) => () => agent(a, { phase: '뽑기', ...TIER.read })))"
    const source = script(body).replace(
      TIER_BLOCK,
      `const TIER = ${JSON.stringify(reversed, null, 2)}`
    )
    expect(problems(source)).toEqual([])
  })
})

describe("brandNames", () => {
  it.each([
    ["삼성 One UI", ["삼성 One UI", "삼성"]],
    ["LG전자", ["LG전자", "LG"]],
    ["KB국민은행", ["KB국민은행", "KB", "국민은행"]],
    [
      "Kyobo Design System (KDS)",
      ["Kyobo Design System (KDS)", "Kyobo", "KDS"],
    ],
    ["11번가", ["11번가"]],
    ["Vibrant", []],
    ["SOCAR Frame 2.0", ["SOCAR Frame 2.0", "SOCAR"]],
  ])("takes the pieces of %s", (name, names) => {
    expect(brandNames(name)).toEqual(names)
  })

  it("holds an all-caps name to its capitals", () => {
    const check = (text: string) =>
      checkWorkflowScript(GOOD.replace("opus 라는 낱말이", text), {
        tiers: WORKFLOW_TIERS,
        brands: brandNames("LINE Design System"),
      })
    expect(check("LINE 화면")).not.toEqual([])
    expect(check("line height")).toEqual([])
  })
})

describe("workflowNamesIn", () => {
  it("reads names from Workflow calls by name and by saved script path", () => {
    const prose = [
      "```js",
      'Workflow({ name: "board-prep-env-check", args: { dir } })',
      "```",
      'or `Workflow({ scriptPath: "${repo_root}/.claude/workflows/other-one.js" })`',
    ].join("\n")
    expect(workflowNamesIn(prose)).toEqual([
      "board-prep-env-check",
      "other-one",
    ])
  })

  it("reads a name after other keys and in single quotes", () => {
    const prose = [
      'Workflow({ args: { dir: "x", name: "decoy" }, name: "board-prep-x" })',
      "Workflow ({ name: 'board-prep-y' })",
      "Workflow({ args: { dir }, scriptPath: '<repo_root>/.claude/workflows/board-prep-z.js' })",
    ].join("\n")
    expect(workflowNamesIn(prose)).toEqual([
      "board-prep-x",
      "board-prep-y",
      "board-prep-z",
    ])
    expect(unnamedWorkflowCalls(prose)).toEqual([])
  })

  it("leaves out a bare mention and a script outside the workflows folder", () => {
    const prose = [
      "the `board-prep-env-check` workflow",
      'Workflow({ scriptPath: "${repo_root}/scripts/other-one.js" })',
      "Workflow({ script: \"export const meta = { name: 'inline' }\" })",
    ].join("\n")
    expect(workflowNamesIn(prose)).toEqual([])
    expect(unnamedWorkflowCalls(prose)).toHaveLength(2)
  })
})

describe("agentTypeProblems", () => {
  const typed = (type: string) =>
    script(`return await agent('x', { phase: '뽑기', ...TIER.read${type} })`)
  const found = (source: string) => agentTypeProblems(source, ["files", "web"])

  it("catches an agent call that names no agent type", () => {
    expect(found(typed(""))).toEqual([
      expect.stringMatching(/^line \d+: agent\(\) has no agentType/),
    ])
  })

  it("catches a type no definition answers to", () => {
    expect(found(typed(", agentType: 'shell'"))).toEqual([
      expect.stringMatching(/agentType "shell" is not one of files, web/),
    ])
  })

  it("passes a known type, and one of two picked by a condition", () => {
    expect(found(typed(", agentType: 'files'"))).toEqual([])
    expect(found(typed(", agentType: args.web ? 'web' : 'files'"))).toEqual([])
  })

  it.each([
    ["one branch of a condition", "args.web ? 'shell' : 'files'", /"shell"/],
    ["a value the script does not spell out", "args.type", /not written out/],
    [
      "a second type, which wins",
      "'files', agentType: 'web'",
      /more than once/,
    ],
  ])("catches %s", (_what, value, message) => {
    expect(found(typed(`, agentType: ${value}`))).toEqual([
      expect.stringMatching(message),
    ])
  })
})
