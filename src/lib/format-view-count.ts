// A fixed locale, so the server and every visitor's browser write the same text.
const FORMAT = new Intl.NumberFormat("ko-KR")

/** A view count as the site shows it: every digit, commas between thousands. */
export function formatViewCount(count: number): string {
  return FORMAT.format(count)
}
