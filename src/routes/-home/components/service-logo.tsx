import { useState } from "react"
import { logoCopies } from "virtual:logo-copies"
import { pickLogoSrc } from "@/lib/logo-copy-src"
import { localLogoPath } from "@/lib/site-config"
import { cn } from "@/lib/utils"

interface Props {
  name: string
  logo?: string
  size?: number
  className?: string
  /** Skip lazy loading for a logo that sits on the first screen. */
  eager?: boolean
}

function pickInitial(name: string): string {
  const trimmed = name.trim()
  if (trimmed.length === 0) return "?"
  return Array.from(trimmed)[0].toUpperCase()
}

function FallbackBadge({
  name,
  size,
  className,
  ariaHidden = true,
}: {
  name: string
  size: number
  className?: string
  ariaHidden?: boolean
}) {
  return (
    <span
      aria-hidden={ariaHidden ? true : undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-secondary text-[11px] font-bold tracking-tight text-secondary-foreground select-none",
        className
      )}
      style={{ width: size, height: size }}
    >
      {pickInitial(name)}
    </span>
  )
}

export function ServiceLogo({
  name,
  logo,
  size = 24,
  className,
  eager = false,
}: Props) {
  const [failed, setFailed] = useState(false)
  // The small copy is a derived file; if it fails, the original gets one try
  // before the badge shows.
  const [copyFailed, setCopyFailed] = useState(false)

  // A new logo address (HMR, navigation to another service) clears a stale
  // failure during render, so the first commit already tries the new image —
  // React's "adjusting state when a prop changes" pattern, with no effect
  // (#537). Every change retries, including a return to an address that
  // failed before: the failure may have been transient.
  const [seenLogo, setSeenLogo] = useState(logo)
  if (logo !== seenLogo) {
    setSeenLogo(logo)
    setFailed(false)
    setCopyFailed(false)
  }

  if (logo && !failed) {
    const original = localLogoPath(logo)
    const picked = pickLogoSrc(original, size, logoCopies)
    const src = copyFailed ? original : picked
    return (
      <img
        src={src}
        alt=""
        aria-hidden
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        width={size}
        height={size}
        onError={() => {
          if (!copyFailed && picked !== original) {
            setCopyFailed(true)
            return
          }
          if (typeof console !== "undefined") {
            console.warn(`[ServiceLogo] failed to load "${logo}", falling back`)
          }
          setFailed(true)
        }}
        className={cn("shrink-0 object-contain select-none", className)}
        style={{ width: size, height: size }}
      />
    )
  }

  return <FallbackBadge name={name} size={size} className={className} />
}
