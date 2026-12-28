// Whether one CI run may speak for a branch that has merged its base since, and
// for which entries: the reading behind
// `pnpm audit:contrast:rebaseline <run id> --merge <ref>`.
//
// The run measured the branch before the merge, so its tree is not HEAD's. Its
// rows still hold for the entries the branch changed when nothing those rows
// were read from has changed since: the entry's own files and the measuring
// code (src/lib/contrast-measurer.ts). Every other entry keeps the rows the
// ref records. Reads git objects only: committed files, no network.

import { spawnSync } from "node:child_process"
import {
  MEASURING_FILES,
  changedParts,
  measuringFingerprint,
  measuringState,
} from "../src/lib/contrast-measurer"
import { readRecord } from "../src/lib/rebaseline-run"
import type { MeasuringState } from "../src/lib/contrast-measurer"

/** The files in `tree` at or under `paths`, with their blob ids, by path. */
type Blobs = Map<string, string>

export interface MergeCheck {
  /** The entries this branch changed against the ref, which the run speaks for. */
  slugs: Array<string>
  measurer: string
}

/** Git in one work tree; null when the command fails. */
export const gitIn =
  (cwd: string) =>
  (...args: Array<string>): string | null => {
    const got = spawnSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    })
    return got.status === 0 ? got.stdout : null
  }

type Git = ReturnType<typeof gitIn>

function blobsIn(git: Git, tree: string, paths: ReadonlyArray<string>): Blobs {
  // `-z` keeps a path with Korean or a quote in it as it is.
  const listed = git("ls-tree", "-r", "-z", tree, "--", ...paths)
  if (listed === null) throw new Error(`git cannot list ${tree}`)
  const blobs: Blobs = new Map()
  for (const line of listed.split("\0")) {
    const [meta, path] = line.split("\t")
    const id = meta?.split(" ")[2]
    if (path !== undefined && id !== undefined) blobs.set(path, id)
  }
  return blobs
}

/** The measuring code of one tree; throws when a version cannot be read. */
export function measuringStateIn(git: Git, tree: string): MeasuringState {
  const show = (path: string): string => {
    const text = git("show", `${tree}:${path}`)
    if (text === null) throw new Error(`cannot read ${path} in ${tree}`)
    return text
  }
  return measuringState({
    blobs: blobsIn(git, tree, MEASURING_FILES),
    workflow: show(".github/workflows/ci.yml"),
    lockfile: show("pnpm-lock.yaml"),
    baseline: show("src/lib/contrast-baseline.ts"),
  })
}

/**
 * What one entry's rows are read from: its document, its preview's folder, and
 * the files under `public/` the preview names in a `src` or `href`, without
 * the shared frame, which counts as measuring code.
 */
function readFrom(git: Git, tree: string, slug: string): Blobs {
  const folder = `public/preview/${slug}`
  const page = git("show", `${tree}:${folder}/preview.html`) ?? ""
  const named = [...page.matchAll(/(?:src|href)=["']\/([^"'?#]+)/g)]
    .map((m) => `public/${m[1]}`)
    .filter((path) => !path.startsWith("public/preview/_runtime/"))
  return blobsIn(git, tree, [`services/${slug}.md`, folder, ...new Set(named)])
}

/** The entries `ref` has a preview of and HEAD does not. */
const removedSince = (git: Git, ref: string): Array<string> => {
  const pages = (tree: string): Array<string> =>
    [...blobsIn(git, tree, ["public/preview"]).keys()].filter((path) =>
      path.endsWith("/preview.html")
    )
  const now = new Set(pages("HEAD"))
  return pages(ref)
    .filter((path) => !now.has(path))
    .map((path) => path.split("/")[2] ?? path)
}

function differing(a: Blobs, b: Blobs): Array<string> {
  return [...new Set([...a.keys(), ...b.keys()])]
    .filter((path) => a.get(path) !== b.get(path))
    .sort()
}

/**
 * The tree the run measured, made present in this clone when it can be: a
 * pull_request run measured GitHub's merge of the base and the branch, which a
 * clone rarely holds, and the same merge made here is the same tree.
 */
function measuredTree(
  git: Git,
  run: string,
  recordText: string | null
): { tree: string } | { reason: string } {
  const record = recordText === null ? null : readRecord(recordText)
  if (record === null) {
    return {
      reason: `run ${run}'s artifact does not say which commit it measured`,
    }
  }
  const held = () => git("cat-file", "-e", `${record.tree}^{tree}`) !== null
  if (held()) return { tree: record.tree }
  const missing = record.parents.filter(
    (sha) => git("cat-file", "-e", `${sha}^{commit}`) === null
  )
  if (missing.length > 0) {
    return {
      reason: `this clone lacks ${missing.join(" and ")}, which run ${run} measured: git fetch origin ${missing.join(" ")}`,
    }
  }
  if (record.parents.length === 2) {
    git("merge-tree", "--write-tree", ...record.parents)
  }
  return held()
    ? { tree: record.tree }
    : {
        reason: `the tree run ${run} measured (${record.tree}) is not in this clone and merging its parents here does not make it: git fetch origin ${record.commit}`,
      }
}

/**
 * The entries `run` may speak for in HEAD's record, or every reason it may
 * not. `previewSlugs` are HEAD's entries with a preview.
 */
export function judgeMerge(
  git: Git,
  input: {
    run: string
    /** The artifact's `contrast-commit.json`, or null without one. */
    recordText: string | null
    ref: string
    previewSlugs: ReadonlyArray<string>
  }
): ({ ok: true } & MergeCheck) | { ok: false; reasons: Array<string> } {
  const { run, ref } = input
  const no = (...reasons: Array<string>) => ({ ok: false as const, reasons })
  if (git("rev-parse", "--verify", "--quiet", `${ref}^{commit}`) === null) {
    return no(`${ref} is not a commit in this clone`)
  }
  if (git("merge-base", "--is-ancestor", ref, "HEAD") === null) {
    return no(
      `HEAD does not hold ${ref}: merge it and commit the merge first (git merge ${ref}; take ${ref}'s side of the three record files where they conflict)`
    )
  }
  const measured = measuredTree(git, run, input.recordText)
  if ("reason" in measured) return no(measured.reason)

  let head: MeasuringState
  let before: MeasuringState
  let own: Array<string>
  try {
    head = measuringStateIn(git, "HEAD")
    before = measuringStateIn(git, measured.tree)
    own = changedParts(measuringStateIn(git, ref), head)
  } catch (e) {
    return no((e as Error).message)
  }
  const reasons: Array<string> = []
  const code = changedParts(before, head)
  if (code.length > 0) {
    reasons.push(
      `the measuring code changed since run ${run}: ${code.join(", ")}`
    )
  }
  const slugs: Array<string> = []
  for (const slug of input.previewSlugs) {
    const now = readFrom(git, "HEAD", slug)
    if (differing(readFrom(git, ref, slug), now).length === 0) continue
    slugs.push(slug)
    const since = differing(readFrom(git, measured.tree, slug), now)
    if (since.length > 0) {
      reasons.push(`${slug} changed since run ${run}: ${since.join(", ")}`)
    }
  }
  if (code.length === 0 && own.length > 0) {
    reasons.push(
      `this branch changes the measuring code against ${ref} (${own.join(", ")}), so every entry has to be measured again`
    )
  } else if (code.length === 0 && slugs.length === 0) {
    const removed = removedSince(git, ref)
    reasons.push(
      removed.length > 0
        ? `this branch only removes ${removed.join(", ")} against ${ref}, whose record still holds its rows`
        : `this branch changes no entry against ${ref}, so ${ref}'s record is already the one to keep`
    )
  }
  return reasons.length > 0
    ? no(...reasons)
    : { ok: true, slugs, measurer: measuringFingerprint(head) }
}
