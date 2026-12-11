// Shiki loads on the first highlight, not with this module, so the vendor-shiki
// chunk stays out of the code every page loads up front (`pnpm test:http` checks).
// One dynamic import of a module that imports shiki statically keeps shiki's
// tree-shaking; importing shiki's entry points dynamically would keep all exports.
export async function highlightRawMarkdown(code: string): Promise<string> {
  const highlighter = await import("./shiki-highlighter")
  return highlighter.highlightRawMarkdown(code)
}
