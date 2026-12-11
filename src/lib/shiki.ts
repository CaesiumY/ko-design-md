// Shiki and the markdown grammar load on the first highlight, not with this
// module: the detail page's loader is the only caller, and a static import
// put the vendor-shiki chunk in the code every page loads up front (#901).
// `pnpm test:http` checks that no page with a screen route loads it up
// front. One dynamic import of a module that imports shiki statically keeps
// shiki's tree-shaking; importing shiki's entry points dynamically here would
// keep all their exports.
export async function highlightRawMarkdown(code: string): Promise<string> {
  const highlighter = await import("./shiki-highlighter")
  return highlighter.highlightRawMarkdown(code)
}
