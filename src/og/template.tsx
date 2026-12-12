import {
  CANVAS,
  COLORS,
  FONT_FAMILY,
  PADDING_BOTTOM,
  PADDING_TOP,
  PADDING_X,
  TYPE,
  pickTitleStyle,
} from "./tokens"

export interface BreadcrumbSegment {
  text: string
  brand?: boolean
}

export interface TitleSegment {
  text: string
  brand?: boolean
}

export interface OgTemplateProps {
  /** Top-row breadcrumb segments rendered with meta caps. */
  breadcrumb: Array<BreadcrumbSegment>
  /** Right-aligned colophon (e.g., "NO. 001 / 2026.05"). */
  colophon?: string
  /** Title segments — supports brand-colored fragments (e.g., the "/" in ko/design.md). */
  titleSegments: Array<TitleSegment>
  /** Subtitle / lede paragraph below the title. */
  lede: string
  /** Base64 data URI for the brand logo. Rendered top-left when present. */
  logoDataUri?: string
}

// 0.85× the title font keeps the mark slightly shorter than the cap height so it
// pairs with the title instead of competing with it, at either title size.
const LOGO_TO_TITLE_RATIO = 0.85

export function OgTemplate({
  breadcrumb,
  colophon,
  titleSegments,
  lede,
  logoDataUri,
}: OgTemplateProps) {
  const renderedTitle = titleSegments.map((s) => s.text).join("")
  // The logo takes ~159px of the row, so a title that just fits without it
  // could overflow; hasLogo steps such titles down to the compact style.
  const titleStyle = pickTitleStyle(renderedTitle, !!logoDataUri)
  const logoSize = Math.round(titleStyle.fontSize * LOGO_TO_TITLE_RATIO)

  return (
    <div
      style={{
        width: CANVAS.width,
        height: CANVAS.height,
        display: "flex",
        flexDirection: "column",
        backgroundColor: COLORS.background,
        fontFamily: FONT_FAMILY,
        // Keeps the side padding inside the 1200px width; satori sizes boxes as
        // content-box like CSS, which would cut off the right edge.
        boxSizing: "border-box",
        paddingLeft: PADDING_X,
        paddingRight: PADDING_X,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          paddingTop: PADDING_TOP,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            paddingBottom: 16,
          }}
        >
          {breadcrumb.map((seg, i) => (
            <span
              key={i}
              style={{
                fontSize: TYPE.metaCaps.fontSize,
                fontWeight: seg.brand ? 700 : TYPE.metaCaps.fontWeight,
                letterSpacing: TYPE.metaCaps.letterSpacing,
                color: seg.brand ? COLORS.brand : TYPE.metaCaps.color,
                textTransform: TYPE.metaCaps.textTransform,
                // satori adds letter-spacing after the last letter too, so the
                // 18px gap counts it in.
                marginRight:
                  i === breadcrumb.length - 1
                    ? 0
                    : 18 - TYPE.metaCaps.letterSpacing,
              }}
            >
              {seg.text}
            </span>
          ))}
          {colophon && (
            <span
              style={{
                marginLeft: "auto",
                fontSize: TYPE.metaCaps.fontSize,
                fontWeight: TYPE.metaCaps.fontWeight,
                letterSpacing: TYPE.metaCaps.letterSpacing,
                color: TYPE.metaCaps.color,
                textTransform: TYPE.metaCaps.textTransform,
                fontVariantNumeric: "tabular-nums",
                // satori adds letter-spacing after the last letter too; pull it
                // back so the colophon ends on the right margin like the hairline.
                marginRight: -TYPE.metaCaps.letterSpacing,
              }}
            >
              {colophon}
            </span>
          )}
        </div>

        <div style={{ height: 1, backgroundColor: COLORS.hairline }} />
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flexGrow: 1,
          paddingTop: 92,
          paddingBottom: PADDING_BOTTOM,
        }}
      >
        {/* The inner row's baseline alignment keeps mixed Hangul/Latin segments
            on one baseline; the outer row centers the logo against it. */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          {logoDataUri && (
            <img
              src={logoDataUri}
              width={logoSize}
              height={logoSize}
              style={{
                width: logoSize,
                height: logoSize,
                objectFit: "contain",
                marginRight: 40,
                // flexShrink defaults to 1, so a very long title would squeeze
                // the mark.
                flexShrink: 0,
              }}
            />
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "baseline",
              ...titleStyle,
            }}
          >
            {titleSegments.map((seg, i) => (
              <span
                key={i}
                style={{
                  color: seg.brand ? COLORS.brand : titleStyle.color,
                  wordBreak: "keep-all",
                }}
              >
                {seg.text}
              </span>
            ))}
          </div>
        </div>

        <span
          style={{
            marginTop: 36,
            fontSize: TYPE.lede.fontSize,
            fontWeight: TYPE.lede.fontWeight,
            letterSpacing: TYPE.lede.letterSpacing,
            color: TYPE.lede.color,
            lineHeight: TYPE.lede.lineHeight,
            wordBreak: "keep-all",
          }}
        >
          {lede}
        </span>
      </div>
    </div>
  )
}
