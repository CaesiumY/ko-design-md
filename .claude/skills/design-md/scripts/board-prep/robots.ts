// Board prep (#790): which addresses robots.txt closes. The collector asks
// twice for a page: about the address it was given, before opening it, and
// about the address the page ended on, once it has loaded. A redirect can
// lead to a path the same robots.txt disallows, or to another host with a
// robots.txt of its own.

import { isAllowed } from "../../../docs-crawler/scripts/crawl/fetch-page"
import type { RobotsRules } from "../../../docs-crawler/scripts/crawl/fetch-page"

/**
 * Answers, for an address, the robots.txt that disallows it, or null. Each
 * origin's robots.txt is read once. An address that is not http(s) (a blank
 * or error page the browser ended on) is not asked about.
 */
export function robotsGate(
  readRules: (origin: string) => Promise<RobotsRules>
): (url: string) => Promise<string | null> {
  const byOrigin = new Map<string, Promise<RobotsRules>>()
  return async (url) => {
    let origin: string
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
        return null
      origin = parsed.origin
    } catch {
      return null
    }
    let rules = byOrigin.get(origin)
    if (rules === undefined) {
      rules = readRules(origin)
      byOrigin.set(origin, rules)
    }
    return isAllowed(url, await rules) ? null : `${origin}/robots.txt`
  }
}
