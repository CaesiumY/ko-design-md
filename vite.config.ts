import { existsSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import { defineConfig } from "vite"
import { configDefaults } from "vitest/config"
import { devtools } from "@tanstack/devtools-vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { nitro } from "nitro/vite"
import { productionCacheRouteRules } from "./src/lib/cache-headers"
import { agentFolderIgnores } from "./src/lib/dev-watch-ignore"
import { legacyLogoRedirectRouteRules } from "./src/lib/legacy-logo-redirects"
import { entryModulesPlugin } from "./src/lib/entry-modules-plugin"
import { lightScopeFile, resolvePreviewLayout } from "./src/lib/preview-layout"
import { logoCopiesPlugin } from "./src/lib/logo-copies-plugin"
import { requireSiteUrlPlugin } from "./src/lib/require-site-url-plugin"
import { siteFrontmatterPlugin } from "./src/lib/site-frontmatter-plugin"
import { packageClosure, packageOf } from "./src/lib/vendor-chunks"
import type { Plugin, UserConfig } from "vite"

const IGNORED_ROLLUP_WARNING_CODES = new Set([
  "EVAL",
  "CIRCULAR_DEPENDENCY",
  "THIS_IS_UNDEFINED",
  "EMPTY_BUNDLE",
])

type RollupOptions = NonNullable<
  NonNullable<UserConfig["build"]>["rollupOptions"]
>

const onRollupWarn: NonNullable<RollupOptions["onwarn"]> = (warning, warn) => {
  if (warning.code && IGNORED_ROLLUP_WARNING_CODES.has(warning.code)) {
    return
  }
  if (
    warning.code === "MODULE_LEVEL_DIRECTIVE" &&
    warning.id?.includes("node_modules")
  ) {
    return
  }
  warn(warning)
}

// Shiki and everything it depends on, so none of it lands in vendor-misc,
// which every page loads up front (src/lib/vendor-chunks.ts).
const SHIKI_PACKAGES = packageClosure(
  dirname(fileURLToPath(import.meta.url)),
  "shiki"
)

function manualVendorChunk(id: string): string | undefined {
  if (!id.includes("node_modules")) return undefined
  if (
    id.includes("/node_modules/react/") ||
    id.includes("/node_modules/react-dom/") ||
    id.includes("/node_modules/scheduler/") ||
    id.includes("/node_modules/use-sync-external-store/")
  ) {
    return "vendor-react"
  }
  if (id.includes("/node_modules/@tanstack/")) return "vendor-tanstack"
  if (
    id.includes("/node_modules/@base-ui/") ||
    id.includes("/node_modules/@floating-ui/") ||
    id.includes("/node_modules/@phosphor-icons/")
  ) {
    return "vendor-ui"
  }
  const pkg = packageOf(id)
  if (pkg !== undefined && SHIKI_PACKAGES.has(pkg)) return "vendor-shiki"
  return "vendor-misc"
}

const appRollupOptions = {
  onwarn: onRollupWarn,
  output: {
    manualChunks: manualVendorChunk,
  },
} satisfies RollupOptions

const nitroRollupOptions = {
  onwarn: onRollupWarn,
} satisfies RollupOptions

const PREVIEW_SLUGS_MODULE_ID = "virtual:preview-slugs"
const RESOLVED_PREVIEW_SLUGS_MODULE_ID = `\0${PREVIEW_SLUGS_MODULE_ID}`

function getPreviewDir(root: string): string {
  return join(root, "public", "preview")
}

function readPreviewSlugs(root: string): Array<string> {
  const previewDir = getPreviewDir(root)
  if (!existsSync(previewDir)) return []

  return readdirSync(previewDir, { withFileTypes: true })
    .filter((entry) => {
      if (!entry.isDirectory() || entry.name.startsWith("_")) return false
      // Ask the resolver rather than naming a file. This is one of the two
      // places that decided which layout ships (the other is PreviewFrame), so
      // a slug that has been merged must be discoverable here or it silently
      // disappears from the site.
      return (
        resolvePreviewLayout((file) =>
          existsSync(join(previewDir, entry.name, file))
        ) !== null
      )
    })
    .map((entry) => entry.name)
    .sort()
}

function previewSlugsPlugin(): Plugin {
  let root = process.cwd()

  return {
    name: "preview-slugs",
    configResolved(config) {
      root = config.root
    },
    resolveId(id) {
      if (id === PREVIEW_SLUGS_MODULE_ID)
        return RESOLVED_PREVIEW_SLUGS_MODULE_ID
      return null
    },
    load(id) {
      if (id !== RESOLVED_PREVIEW_SLUGS_MODULE_ID) return null

      const previewDir = getPreviewDir(root)
      const slugs = readPreviewSlugs(root)
      if (existsSync(previewDir)) {
        for (const slug of slugs) {
          const layout = resolvePreviewLayout((file) =>
            existsSync(join(previewDir, slug, file))
          )
          if (layout !== null) {
            this.addWatchFile(join(previewDir, slug, lightScopeFile(layout)))
          }
        }
      }

      return `export const previewSlugs = ${JSON.stringify(slugs)};\n`
    },
  }
}

// Catalog-mutable assets — preview iframe HTML and logo files — are edited
// during onboarding and ad-hoc fixes. Vite's built-in static middleware sends
// no `Cache-Control` header for `public/` files, so browsers heuristic-cache
// them and edits don't appear without a hard refresh (a recurring confusion).
// This plugin sets `Cache-Control: no-cache` for those paths only, leaving
// HMR and other Vite-handled responses untouched. The same handler is wired
// to both `configureServer` (vite dev) and `configurePreviewServer`
// (vite preview) so behavior is consistent across local modes. Production
// headers are set by nitro `routeRules` (productionCacheRouteRules in
// src/lib/cache-headers.ts), which land in the Vercel build output.
function previewCacheHeadersPlugin(): Plugin {
  const isCatalogMutablePath = (url: string | undefined): boolean => {
    if (!url) return false
    return url.startsWith("/preview/") || url.startsWith("/logos/")
  }
  return {
    name: "preview-cache-headers",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (isCatalogMutablePath(req.url)) {
          res.setHeader("Cache-Control", "no-cache")
        }
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (isCatalogMutablePath(req.url)) {
          res.setHeader("Cache-Control", "no-cache")
        }
        next()
      })
    },
  }
}

const __dirname = dirname(fileURLToPath(import.meta.url))

const config = defineConfig({
  resolve: {
    // Native tsconfig path alias resolution (vite >= 8): vite auto-discovers the
    // root `tsconfig.json` and honors the `paths` field (`@/* → ./src/*`).
    tsconfigPaths: true,
    // Explicit alias fallback for environments where the native resolver
    // does not apply (notably vitest's SSR worker). Keeps `@/...` imports
    // working uniformly across dev / build / test.
    alias: {
      "@": join(__dirname, "src"),
    },
  },
  build: {
    rollupOptions: appRollupOptions,
  },
  server: {
    // The dev server watches the whole project root. Agent sessions keep
    // worktrees and scratch output (hundreds of preview.html copies) under
    // `.claude/worktrees` and `.claude/cache`, and every write there reloads open
    // pages.
    watch: {
      ignored: agentFolderIgnores(__dirname),
    },
  },
  test: {
    // Stale `git worktree` checkouts under .claude/worktrees/ carry their own
    // src/**/*.test.ts copies; without this exclude a local `pnpm test` runs
    // them against mismatched node_modules and reports false failures
    // (CI never sees them — it checks out a clean tree). Within .claude/, scoped
    // to those two generated directories rather than all of it so the
    // docs-crawler skill's own unit tests are actually gated.
    //
    // e2e/ holds the Playwright suite (`pnpm test:e2e`). Its `*.spec.ts` files
    // match vitest's default include, and they need a browser and a running
    // server that `pnpm test` (and CI's build job) does not have.
    exclude: [
      ...configDefaults.exclude,
      "**/.claude/worktrees/**",
      "**/.claude/cache/**",
      "e2e/**",
    ],
    // What it checks, and what it cannot see: its head comment.
    setupFiles: ["./src/lib/shipped-preview-guard.ts"],
    // Tests assume no site origin. Without this pin, a VITE_SITE_URL left in
    // the shell or in .env.local fails the SEO and site-config tests. Cases
    // that need a value use `vi.stubEnv`. The view-count store's address and
    // key are pinned too, so no test can reach the real store.
    env: { VITE_SITE_URL: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "" },
  },
  plugins: [
    requireSiteUrlPlugin(),
    previewSlugsPlugin(),
    logoCopiesPlugin(),
    siteFrontmatterPlugin(),
    entryModulesPlugin(),
    previewCacheHeadersPlugin(),
    devtools(),
    // Nitro starts a dev server runner on any Vite dev server, vitest's
    // included, and vitest's close never stops it. Tests need no Nitro.
    process.env.VITEST
      ? null
      : nitro({
          rollupConfig: nitroRollupOptions,
          routeRules: {
            ...productionCacheRouteRules,
            ...legacyLogoRedirectRouteRules,
          },
          // Seoul, near the visitors. The view-count store the functions call is
          // in Tokyo to be close by: change one region with the other in mind
          // (docs/adr/0026).
          vercel: { functions: { regions: ["icn1"] } },
        }),
    tailwindcss(),
    tanstackStart(),
    // React Compiler, Rust port (oxc-transform-react, experimental upstream):
    // memoizes components and hooks at build time. Its version is pinned to
    // this plugin's peer range - see the `react-compiler` dependabot group.
    viteReact({ compiler: true }),
  ],
})

export default config
