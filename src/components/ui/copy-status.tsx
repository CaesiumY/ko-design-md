import type { ReactNode } from "react"

interface Props {
  copied: boolean
  /** Read out once the copy lands. Say what was copied, not a bare "복사됨". */
  message: string
  /** The copy button, drawn as is. */
  children: ReactNode
}

/**
 * A copy button with the live region that announces the copy to a screen reader.
 *
 * The region sits beside the button, not inside it: a button makes its
 * descendants presentational, which would strip role="status" and silence it.
 * No wrapper is added, so a grid or flex parent still lays out the button
 * itself, and sr-only (position: absolute) keeps the region from taking a track
 * or a gap of its own. The region stays mounted and empties on revert, so
 * nothing is announced on the way back.
 */
export function CopyStatus({ copied, message, children }: Props) {
  return (
    <>
      {children}
      <span role="status" className="sr-only">
        {copied ? message : ""}
      </span>
    </>
  )
}
