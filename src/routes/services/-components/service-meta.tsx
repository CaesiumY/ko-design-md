import { ServiceMetaBar } from "./service-meta-bar"
import type { ServiceFrontmatter } from "@/lib/content-types"
import { ServiceLogo } from "@/routes/-home/components/service-logo"

interface Props {
  frontmatter: ServiceFrontmatter
  tagline?: string
}

export function ServiceMeta({ frontmatter, tagline }: Props) {
  return (
    <header
      className="border-b pb-8"
      style={{ borderColor: "var(--rule-strong)" }}
    >
      <ServiceMetaBar frontmatter={frontmatter} />

      {/* flex-wrap lets the H1 drop to its own line under the 80px mark on a
          narrow viewport instead of overflowing. */}
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
        <ServiceLogo
          name={frontmatter.name}
          logo={frontmatter.logo}
          size={80}
          eager
          // 폴백 배지의 text-[11px] 은 80px 박스에서 너무 작다. tailwind-merge 가
          // font-size 를 덮으므로 text-3xl 로 목록의 비율(11px/24)에 가깝게 맞춘다.
          className="text-3xl"
        />
        <h1
          className="text-display text-5xl leading-[1.0] font-black tracking-tighter sm:text-6xl lg:text-7xl"
          style={{ letterSpacing: "-0.06em" }}
        >
          {frontmatter.name}
        </h1>
      </div>

      {frontmatter.design_system_name && (
        <p className="text-meta-caps mt-4 text-muted-foreground">
          Design system ·{" "}
          <span className="font-bold text-foreground">
            {frontmatter.design_system_name}
          </span>
        </p>
      )}

      {tagline && (
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-foreground sm:text-xl">
          {tagline}
        </p>
      )}
    </header>
  )
}
