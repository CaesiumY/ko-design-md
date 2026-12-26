// Board prep, screen collection: the stylesheets of one open page, as the
// browser holds them. Nothing here asks for an address: an outside sheet's
// text is what the browser received while it opened the page. Playwright's
// `response.body()` is not used, as it may fetch an address again.
//
// Frames and shadow roots are not read, as in `page.ts`.

import type { CDPSession, Page } from "playwright"
import type { FoundSheet } from "./sheets"

// How long to wait for a sheet still on its way once the page is measured.
const PENDING_MS = 5_000

interface Loading {
  url: string
  /** The document that asked for it; another one after a client redirect. */
  loaderId: string
  frameId: string | undefined
  status?: number
  type?: string
  done: Promise<{ text: string } | { error: string }>
  settle: (outcome: { text: string } | { error: string }) => void
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

// An error status names the reason better than what the browser says of it.
const refused = ({ status }: Loading) =>
  status !== undefined && status >= 400 ? { error: `HTTP ${status}` } : null

function outcomeOf(
  sheet: Loading,
  text: string
): { text: string } | { error: string } {
  const refusal = refused(sheet)
  if (refusal) return refusal
  // An error page served as a success; a browser does not take it for a sheet.
  if (sheet.type === "text/html") return { error: "answered with text/html" }
  return { text }
}

/**
 * Runs inside the page: the sheets it holds beside the files it received.
 * Self-contained: it is shipped as source text.
 */
function readHeld() {
  const written = (rules: CSSRuleList) =>
    [...rules].map((rule) => rule.cssText).join("\n")
  // A constructed sheet drops @import, so it is left out on both sides.
  const compared = (rules: CSSRuleList) =>
    [...rules]
      .filter((rule) => !(rule instanceof CSSImportRule))
      .map((rule) => rule.cssText)
      .join("\n")
  const parsed = (text: string) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    return compared(sheet.cssRules)
  }

  const styles: Array<string> = []
  const scripted: Array<string> = []
  const linked: Array<{ url: string; rules: string | null }> = []
  const unapplied: Array<string> = []

  const follow = (rules: CSSRuleList) => {
    for (const rule of rules)
      if (rule instanceof CSSImportRule && rule.styleSheet)
        addLinked(rule.styleSheet)
  }
  const addLinked = (sheet: CSSStyleSheet) => {
    let rules: string | null = null
    try {
      rules = written(sheet.cssRules)
      follow(sheet.cssRules)
    } catch {
      // another origin's sheet, which the page may not read
    }
    if (sheet.href !== null) linked.push({ url: sheet.href, rules })
  }

  for (const style of document.querySelectorAll("style")) {
    const text = style.textContent
    if (text.trim() !== "") styles.push(text)
    if (!style.sheet) continue
    follow(style.sheet.cssRules)
    if (compared(style.sheet.cssRules) !== parsed(text))
      scripted.push(written(style.sheet.cssRules))
  }
  for (const sheet of document.adoptedStyleSheets)
    scripted.push(written(sheet.cssRules))
  for (const sheet of document.styleSheets)
    if (!(sheet.ownerNode instanceof HTMLStyleElement)) addLinked(sheet)
  for (const link of document.querySelectorAll<HTMLLinkElement>(
    "link[rel~='stylesheet' i][href]"
  ))
    if (!link.sheet && link.href !== "") unapplied.push(link.href)
  return { url: location.href, styles, scripted, linked, unapplied }
}

const withoutHash = (url: string) => url.replace(/#.*$/, "")

export interface SheetWatch {
  /** Every sheet of the page as it stands: its text, or why there is none. */
  read: () => Promise<Array<FoundSheet>>
}

/** Starts keeping what the page receives; call it before the page navigates. */
export async function watchSheets(page: Page): Promise<SheetWatch> {
  const cdp: CDPSession = await page.context().newCDPSession(page)
  const loading = new Map<string, Loading>()
  // Addresses a redirect passed through, which a link still names.
  const passed = new Map<string, Array<string>>()

  cdp.on("Network.requestWillBeSent", (e) => {
    if (e.type !== "Stylesheet") return
    if (e.redirectResponse) {
      const before = passed.get(e.requestId) ?? []
      passed.set(e.requestId, [...before, withoutHash(e.redirectResponse.url)])
    }
    const known = loading.get(e.requestId)
    if (known) {
      known.url = e.request.url
      return
    }
    let settle!: Loading["settle"]
    const done = new Promise<{ text: string } | { error: string }>(
      (resolve) => (settle = resolve)
    )
    loading.set(e.requestId, {
      url: e.request.url,
      loaderId: e.loaderId,
      frameId: e.frameId,
      done,
      settle,
    })
  })
  cdp.on("Network.responseReceived", (e) => {
    const sheet = loading.get(e.requestId)
    if (!sheet) return
    sheet.status = e.response.status
    sheet.type = e.response.mimeType
  })
  cdp.on("Network.loadingFinished", (e) => {
    const sheet = loading.get(e.requestId)
    if (!sheet) return
    cdp
      .send("Network.getResponseBody", { requestId: e.requestId })
      .then(({ body, base64Encoded }) =>
        base64Encoded ? Buffer.from(body, "base64").toString("utf8") : body
      )
      .then(
        (text) => sheet.settle(outcomeOf(sheet, text)),
        (error: unknown) => sheet.settle({ error: messageOf(error) })
      )
  })
  cdp.on("Network.loadingFailed", (e) => {
    const sheet = loading.get(e.requestId)
    if (!sheet) return
    const why = e.blockedReason ? ` (${e.blockedReason})` : ""
    sheet.settle(refused(sheet) ?? { error: `${e.errorText}${why}` })
  })
  await cdp.send("Network.enable")

  const received = async (): Promise<Array<FoundSheet>> => {
    const { frameTree } = await cdp.send("Page.getFrameTree")
    const late = new Promise<{ error: string }>((resolve) =>
      setTimeout(
        () => resolve({ error: "the answer did not finish" }),
        PENDING_MS
      ).unref()
    )
    return Promise.all(
      [...loading.values()]
        .filter(
          (sheet) =>
            sheet.frameId === frameTree.frame.id &&
            sheet.loaderId === frameTree.frame.loaderId
        )
        .map(async (sheet) => ({
          kind: "file" as const,
          url: sheet.url,
          ...(await Promise.race([sheet.done, late])),
        }))
    )
  }

  return {
    read: async () => {
      const files = await received()
      const held = await page.evaluate(readHeld)
      const known = new Set([
        ...files.map((sheet) => withoutHash(sheet.url)),
        ...[...passed.values()].flat(),
      ])
      const rest: Array<FoundSheet> = []
      for (const { url, rules } of held.linked)
        if (!known.has(withoutHash(url)))
          rest.push(
            rules === null
              ? { kind: "file", url, error: "the page may not read it" }
              : { kind: "rules", url, text: rules }
          )
      for (const url of held.unapplied)
        if (!known.has(withoutHash(url)))
          rest.push({ kind: "file", url, error: "the page did not load it" })
      return [
        ...files,
        ...rest,
        ...held.styles.map((text) => ({
          kind: "style" as const,
          url: held.url,
          text,
        })),
        ...held.scripted
          .filter((text) => text !== "")
          .map((text) => ({ kind: "rules" as const, url: held.url, text })),
      ]
    },
  }
}
