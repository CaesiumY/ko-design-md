// The User-Agent each of our fetchers sends: the form self-identifying bots use.
// Some sites answer 200 with a blank page to a name that does not start this
// way. It is not a browser's: our name and address stay in it, and a site that
// blocks it is left alone rather than asked again under another name.

const REPO_URL = "https://github.com/CaesiumY/ko-design-md"

const botUserAgent = (nameAndVersion: string) =>
  `Mozilla/5.0 (compatible; ${nameAndVersion}; +${REPO_URL})`

/** The screen collector of the design-md skill. */
export const COLLECTOR_USER_AGENT = botUserAgent("ko-design-md-board-prep/0.1")

/** The docs crawler. */
export const CRAWLER_USER_AGENT = botUserAgent("ko-design-md-docs-crawler/0.1")
