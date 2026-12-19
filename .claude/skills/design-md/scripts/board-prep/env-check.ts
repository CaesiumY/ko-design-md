import { createHash, randomInt } from "node:crypto"
import { tmpdir, userInfo } from "node:os"
import { join, resolve } from "node:path"
import { deflateSync } from "node:zlib"

// Board prep's environment check: a picture of a code only this script knows,
// which the one-agent check workflow must read and write back. The code is new
// on every run, so a right answer shows the agent opened the picture and wrote
// into the entry cache; nothing in its prompt holds the code.

/** Where the check's files sit in the entry cache. */
export const ENV_CHECK_DIR = "board-prep/env-check"
export const PROBE_FILE = "probe.png"
/** The agent writes `{"code": "…"}` here. */
export const ANSWER_FILE = "answer.json"
// Windows paths match without regard to case, so prepare and verify agree.
const cacheKey = (cacheDir: string) =>
  process.platform === "win32"
    ? resolve(cacheDir).toLowerCase()
    : resolve(cacheDir)

// The user running the check, as a folder name, so an onboarding by another
// user does not share the folder. The name can be worked out by anyone, so a
// folder found there is held to `unsafeKeyFolder` before it is written to.
const currentUser = () => {
  try {
    return userInfo().username
  } catch {
    return (
      process.env.USER ??
      process.env.USERNAME ??
      String(process.getuid?.() ?? "user")
    )
  }
}

// Letters a folder name keeps, plus a hash of the whole name, so two names
// that differ only outside them (홍길동, 김철수) still get two folders.
const userFolder = (user: string) =>
  `ko-design-md-env-check-${user.replace(/[^\w.-]/g, "_")}-${createHash(
    "sha256"
  )
    .update(user)
    .digest("hex")
    .slice(0, 8)}`

/**
 * Where the code is kept: the OS temp folder, outside the repository, so an
 * agent reading the entry cache cannot find the answer next to the picture.
 * One folder per user and one file per entry cache, so two onboardings do not
 * share a code.
 */
export const codeFileFor = (cacheDir: string, user = currentUser()) =>
  join(
    tmpdir(),
    userFolder(user),
    `${createHash("sha256").update(cacheKey(cacheDir)).digest("hex").slice(0, 16)}.json`
  )

/** What `unsafeKeyFolder` reads of the answer-key folder, from `lstatSync`. */
export type KeyFolderStat = {
  isSymbolicLink: () => boolean
  isDirectory: () => boolean
  uid: number
  mode: number
}

/**
 * Why the answer-key folder cannot be trusted, or undefined when it can. The
 * folder sits in a shared temp folder under a name anyone can work out, so one
 * another user made first could refuse the write or hold a link that sends it
 * to another file. `uid` is undefined where there are no user ids (Windows,
 * whose temp folder is the user's own); only the link and folder checks apply.
 */
export const unsafeKeyFolder = (
  stat: KeyFolderStat,
  uid: number | undefined
): string | undefined => {
  if (stat.isSymbolicLink()) return "is a link"
  if (!stat.isDirectory()) return "is not a folder"
  if (uid === undefined) return undefined
  if (stat.uid !== uid) return "belongs to another user"
  if (stat.mode & 0o022) return "can be written to by other users"
  return undefined
}

/** Pixels per glyph cell, and blank cells around the code. */
export const CELL = 12
export const MARGIN = 2
/** Glyph rows, and the columns one glyph takes with the gap after it. */
export const GLYPH_ROWS = 7
export const GLYPH_PITCH = 6

// 5x7 digit glyphs. 0 and 1 are left out: they are the pair a reader is most
// likely to mistake for letters.
export const GLYPHS: Record<string, ReadonlyArray<string>> = {
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
}

/** A fresh four-digit code drawn from the glyph set. */
export function newCode(): string {
  const digits = Object.keys(GLYPHS)
  return Array.from({ length: 4 }, () => digits[randomInt(digits.length)]).join(
    ""
  )
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes: Buffer): number {
  let c = 0xffffffff
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}

/** The code as a PNG: dark glyphs on a light ground, one glyph cell = CELL px. */
export function drawCode(code: string): Buffer {
  const glyphs = [...code].map((d) => {
    const g = GLYPHS[d]
    if (!g) throw new Error(`no glyph for "${d}"`)
    return g
  })
  const cols = MARGIN * 2 + glyphs.length * GLYPH_PITCH - 1
  const rows = MARGIN * 2 + GLYPH_ROWS
  const width = cols * CELL
  const height = rows * CELL
  const ink = (x: number, y: number) => {
    const c = Math.floor(x / CELL) - MARGIN
    const r = Math.floor(y / CELL) - MARGIN
    if (c < 0 || r < 0 || r >= GLYPH_ROWS) return false
    const g = glyphs[Math.floor(c / GLYPH_PITCH)]
    return g?.[r]?.[c % GLYPH_PITCH] === "1"
  }
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1)
    for (let x = 0; x < width; x++) {
      const v = ink(x, y) ? 0x1a : 0xf5
      raw.fill(v, row + 1 + x * 3, row + 4 + x * 3)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // truecolour RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

export type Verdict = { ok: true } | { ok: false; reason: string }

/** Whether the answer file's text carries the expected code. */
export function judgeAnswer(
  expected: string,
  text: string | undefined
): Verdict {
  if (text === undefined)
    return { ok: false, reason: "no answer file: the agent wrote nothing" }
  let answer: unknown
  try {
    answer = JSON.parse(text)
  } catch {
    return { ok: false, reason: "the answer file is not JSON" }
  }
  // A number is the same digits written without quotes; no glyph is 0, so no
  // leading zero is lost.
  const raw = (answer as { code?: unknown } | null)?.code
  const code = typeof raw === "number" ? String(raw) : raw
  if (typeof code !== "string")
    return { ok: false, reason: 'the answer has no "code" string or number' }
  // The check is whether the agent opened the picture and wrote to the cache,
  // not how it wrote the digits, so spacing, commas and full-width digits pass.
  if (code.normalize("NFKC").replace(/\D/g, "") !== expected)
    return {
      ok: false,
      reason: `the answer reads "${code}", the picture holds "${expected}"`,
    }
  return { ok: true }
}
