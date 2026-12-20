import { track } from "@vercel/analytics"
import { Button } from "@/components/ui/button"

interface Props {
  raw: string
  slug: string
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  )
}

// Built from `raw` in the browser: the page already holds the exact bytes, and it
// keeps this human control off `/services/{slug}/llms.txt`, the agent surface.
function saveAs(raw: string, filename: string) {
  const url = URL.createObjectURL(
    new Blob([raw], { type: "text/markdown;charset=utf-8" })
  )
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  // Attached for the click and revoked late: older WebKit ignores a click on a
  // detached anchor, and revoking in the same tick can cancel a download the
  // browser has not started reading yet. The delay follows FileSaver.js; one
  // leaked blob URL for 40 s costs nothing.
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 40_000)
}

// The suggested save name, shared by everything that shows the saved file's name.
export function downloadFilename(slug: string): string {
  return `${slug}.md`
}

export function DownloadButton({ raw, slug }: Props) {
  function download() {
    saveAs(raw, downloadFilename(slug))

    // Its own event so the metric counting copies and downloads together can still
    // split them. Guarded like the copy hook: a dropped event must not cost the reader.
    try {
      track("design_md_download", { slug })
    } catch {
      // Measurement is best-effort.
    }
  }

  return (
    <Button
      onClick={download}
      variant="outline"
      size="lg"
      className="mt-3 w-full justify-start tracking-tight transition-opacity duration-200 hover:opacity-90 active:scale-[0.98]"
    >
      <span className="inline-flex items-center gap-2.5">
        <DownloadIcon className="size-4" />
        <span>DESIGN.md 다운로드</span>
      </span>
    </Button>
  )
}
