import { useEffect, useRef, useState } from "react"

import type { PreviewTheme } from "./preview-theme-toggle"

interface Props {
  slug: string
  theme: PreviewTheme
}

const DEFAULT_HEIGHT = 1200

export function PreviewFrame({ slug, theme }: Props) {
  // No inline pre-hydration script: changing iframe.style.height before React
  // hydrates is a mismatch, and React then attaches no handlers in that subtree
  // (the toggle goes inert). A brief 1200px → measured-height step is the cost.
  const [height, setHeight] = useState<number>(DEFAULT_HEIGHT)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  // The merged preview reads its theme off `<html data-theme>`, and its runtime
  // watches that attribute. Setting it here rather than loading a different
  // file is what makes a theme switch free of a navigation.
  //
  // The document may not be there yet on first render, and `load` can fire
  // before this effect runs for a cached iframe, so the attribute is written on
  // both paths. postMessage covers the case this component does not have:
  // an embedder on another origin, which cannot reach contentDocument.
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    function applyTheme() {
      const doc = iframe?.contentDocument
      if (doc?.documentElement)
        doc.documentElement.setAttribute("data-theme", theme)
      iframe?.contentWindow?.postMessage(
        { type: "preview-theme", value: theme },
        window.location.origin
      )
    }

    applyTheme()
    iframe.addEventListener("load", applyTheme)
    return () => iframe.removeEventListener("load", applyTheme)
    // `slug` is a dependency though the body never reads it: the iframe is keyed
    // by slug, so without it the listener stays on the detached element and the
    // new document opens light while the toggle still reads dark.
  }, [theme, slug])

  // Same-origin iframe lets us read contentDocument directly. We measure on
  // load and on every body resize, plus poll briefly after mount for the
  // cached-iframe case where `load` fired before the listener attached.
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    let cancelled = false
    let observer: ResizeObserver | null = null

    function measure() {
      if (cancelled) return
      const doc = iframe?.contentDocument
      const next = doc?.body.scrollHeight ?? 0
      if (next > 0) setHeight(next)
    }

    function attachObserver() {
      if (cancelled) return
      const doc = iframe?.contentDocument
      if (!doc?.body) return
      observer?.disconnect()
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(measure)
        observer.observe(doc.body)
      }
      measure()
    }

    function onLoad() {
      attachObserver()
    }

    iframe.addEventListener("load", onLoad)
    attachObserver()
    const tries = [50, 200, 600, 1500]
    const timers = tries.map((ms) => window.setTimeout(measure, ms))

    return () => {
      cancelled = true
      iframe.removeEventListener("load", onLoad)
      observer?.disconnect()
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [theme, slug])

  // One document serves both themes, so a theme switch leaves no history entry
  // for the Back button to undo. A slug change navigates and keys the element.
  const src = `/preview/${slug}/preview.html`

  return (
    <iframe
      key={slug}
      ref={iframeRef}
      src={src}
      loading="lazy"
      title={`${slug} design preview (${theme})`}
      // The frame never scrolls: it takes its document's height, and shows no bars
      // before that is measured. Whether CSS on the iframe does the same in every
      // browser is unconfirmed.
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- See above.
      scrolling="no"
      style={{
        width: "100%",
        height,
        border: "1px solid var(--rule-strong)",
        display: "block",
        background: theme === "dark" ? "#0a0a0a" : "#ffffff",
      }}
    />
  )
}

export function PreviewUnavailable() {
  return (
    <div
      className="border p-12 text-center"
      style={{ borderColor: "var(--rule-strong)" }}
    >
      <p className="text-meta-caps">PREVIEW</p>
      <p className="mt-3 text-muted-foreground">
        이 항목은 아직 디자인 프리뷰가 준비되지 않았습니다.
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        DESIGN.md 탭에서 항목 문서를 그대로 확인할 수 있습니다.
      </p>
    </div>
  )
}
