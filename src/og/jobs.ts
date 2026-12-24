import fs from "node:fs"
import path from "node:path"
import { getCategoryStyle } from "../lib/category-style"
import { sortDocsByAdded } from "../lib/content-parser"
import { buildDoc } from "../lib/site-frontmatter"
import { ogLede } from "../lib/og-lede"
import { loadOgLogo } from "./load-logo"
import type { ServiceDoc } from "../lib/content-types"
import type { BreadcrumbSegment, OgTemplateProps } from "./template"

// Every social card the build draws, and the text on it. `scripts/build-og.ts`
// renders this list; `og-font-coverage.test.ts` checks its characters against
// the card fonts, and `margins.test.ts` draws it to check the side and bottom
// margins.

// Hero issue mark (this and the default card's breadcrumb) — keep in sync with
// src/routes/-home/components/hero.tsx
const COLOPHON_DEFAULT = "NO. 001 / 2026.05"

export interface OgJob extends OgTemplateProps {
  outputName: string
}

function buildDefaultJob(): OgJob {
  return {
    outputName: "default.png",
    breadcrumb: [
      { text: "CATALOG" },
      { text: "KOREAN DESIGN" },
      { text: "- LLM CONTEXT", brand: true },
    ],
    colophon: COLOPHON_DEFAULT,
    titleSegments: [
      { text: "ko" },
      { text: "/", brand: true },
      { text: "design.md" },
    ],
    lede: "한국 서비스의 시그니처 디자인을 LLM 컨텍스트로.",
  }
}

function buildServiceJob(doc: ServiceDoc): OgJob {
  const cat = getCategoryStyle(doc.frontmatter.category)
  const breadcrumb: Array<BreadcrumbSegment> = [
    { text: "CATALOG" },
    { text: "/" },
    { text: `${cat.koIndex}.`, brand: true },
    { text: cat.label },
  ]
  return {
    outputName: `${doc.frontmatter.slug}.png`,
    breadcrumb,
    colophon: doc.frontmatter.last_updated
      ? `UPDATED · ${doc.frontmatter.last_updated}`
      : undefined,
    titleSegments: [{ text: doc.frontmatter.name }],
    lede: ogLede(doc.tagline),
    logoDataUri: loadOgLogo(doc.frontmatter.logo),
  }
}

export function collectOgJobs(): Array<OgJob> {
  const servicesDir = path.resolve(process.cwd(), "services")
  const jobs: Array<OgJob> = [buildDefaultJob()]

  if (!fs.existsSync(servicesDir)) return jobs

  const fileNames = fs.readdirSync(servicesDir).filter((f) => f.endsWith(".md"))

  const docs = sortDocsByAdded(
    fileNames.map((fileName) => {
      const fullPath = path.join(servicesDir, fileName)
      const raw = fs.readFileSync(fullPath, "utf-8")
      // Mirror Vite's import.meta.glob path style so deriveSlug() stays consistent.
      return buildDoc(`/services/${fileName}`, raw)
    })
  )

  for (const doc of docs) jobs.push(buildServiceJob(doc))

  return jobs
}
