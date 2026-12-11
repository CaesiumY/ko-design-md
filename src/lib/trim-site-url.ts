// The one trimming rule for the site origin: no leading space, and no trailing
// spaces or slashes. The build check, `site-config.ts` and `seo-feed.ts` all
// judge this result, so none accepts a value that comes out empty later.
//
// It does not check for an http(s) origin: the deploy environment's value is not
// readable from here, so a stricter build check could stop a working deploy.
// `seo-feed.ts` adds that check for its own output.
export function trimSiteUrl(raw: string): string {
  return raw.trim().replace(/[\s/]+$/, "")
}
