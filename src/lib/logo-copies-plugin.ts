import { join } from "node:path"
import { listLogoCopies } from "./logo-copies-list"
import { LOGO_COPY_WIDTHS } from "./logo-copy-src"
import type { Plugin } from "vite"

// `virtual:logo-copies`: which PNG logos have a small WebP copy, read from
// public/logos/w{width}/ at build time (same pattern as `virtual:preview-slugs`).
// `pickLogoSrc` uses it; vitest loads this plugin through vite.config.ts too.

export const LOGO_COPIES_MODULE_ID = "virtual:logo-copies"

const RESOLVED_ID = `\0${LOGO_COPIES_MODULE_ID}`

export function logoCopiesPlugin(): Plugin {
  let root = process.cwd()
  return {
    name: "logo-copies",
    configResolved(config) {
      root = config.root
    },
    // The list is read from folders, not from one file Vite already watches, so
    // a copy added or removed while `pnpm dev` runs must invalidate the module.
    configureServer(server) {
      const dir = join(root, "public/logos")
      const folders = [dir, ...LOGO_COPY_WIDTHS.map((w) => join(dir, `w${w}`))]
      server.watcher.add(folders)
      const refresh = (file: string) => {
        if (!folders.some((f) => file.startsWith(f))) return
        if (!/\.(png|webp)$/.test(file)) return
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) server.reloadModule(mod)
      }
      server.watcher.on("add", refresh)
      server.watcher.on("unlink", refresh)
      server.watcher.on("change", refresh)
    },
    resolveId(id) {
      return id === LOGO_COPIES_MODULE_ID ? RESOLVED_ID : null
    },
    load(id) {
      if (id !== RESOLVED_ID) return null
      const dir = join(root, "public/logos")
      const copies = listLogoCopies(dir)
      for (const width of LOGO_COPY_WIDTHS)
        for (const name of copies[width])
          this.addWatchFile(
            join(dir, `w${width}`, name.replace(/\.png$/, ".webp"))
          )
      return `export const logoCopies = ${JSON.stringify(copies)};\n`
    },
  }
}
