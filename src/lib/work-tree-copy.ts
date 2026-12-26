// A throwaway copy of the working tree in the system's temporary folder, for a
// command that has to change source files to do its work. The tree itself stays
// as it is, so lint, tests and commits there never meet a half-made change.

import { execFileSync } from "node:child_process"
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
} from "node:fs"
import { dirname, join } from "node:path"

/** A copy's folder name starts with this and the id of the process it is for. */
const PREFIX = "ko-design-md-copy-"
const OWNED = new RegExp(`^${PREFIX}(\\d+)-`)

const PACKAGES = "node_modules"

/**
 * Copies every file under `root` that git tracks or would offer to add, with
 * its content on disk now, into a new folder under `parent`, and links the
 * packages of `root` there. Returns the folder.
 */
export function copyWorkTree(root: string, parent: string): string {
  const listed = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 }
  )
  // The real path, since a module's own URL is one: macOS links its temp folder.
  const copy = mkdtempSync(
    join(realpathSync(parent), `${PREFIX}${process.pid}-`)
  )
  try {
    for (const file of new Set(listed.split("\0"))) {
      // A tracked file can be gone, and a nested repository is listed as a folder.
      const from = join(root, file)
      if (!statSync(from, { throwIfNoEntry: false })?.isFile()) continue
      const to = join(copy, file)
      mkdirSync(dirname(to), { recursive: true })
      copyFileSync(from, to)
    }
    // "junction" because Windows asks for a privilege to make any other link.
    symlinkSync(join(root, PACKAGES), join(copy, PACKAGES), "junction")
  } catch (error) {
    removeCopy(copy)
    throw error
  }
  return copy
}

/** Removes a copy, and never what its package link leads to. */
export function removeCopy(copy: string): void {
  // The link goes first, so that no recursive removal can walk through it.
  const link = join(copy, PACKAGES)
  if (lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) {
    unlinkSync(link)
  }
  // Windows holds a folder for a moment after a process in it ends.
  rmSync(copy, { recursive: true, force: true, maxRetries: 5 })
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // A process of another user is there, and only refuses the signal.
    return (error as NodeJS.ErrnoException).code === "EPERM"
  }
}

/**
 * Removes the copies under `parent` whose process is gone, as after a kill that
 * let nothing clean up. An id another process has taken since reads as alive
 * and keeps its copy, so that a live run never loses one. Call it before making
 * a copy: one named after this very process is then a past process's, whose id
 * came round again. Returns the copies it could not remove.
 */
export function sweepCopies(parent: string): Array<string> {
  const stuck: Array<string> = []
  for (const name of readdirSync(parent)) {
    const pid = Number(OWNED.exec(name)?.[1] ?? NaN)
    if (Number.isNaN(pid) || (pid !== process.pid && alive(pid))) continue
    try {
      removeCopy(join(parent, name))
    } catch {
      stuck.push(join(parent, name))
    }
  }
  return stuck
}
