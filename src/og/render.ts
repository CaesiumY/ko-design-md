import satori from "satori"
import sharp from "sharp"
import { loadOgFonts } from "./load-fonts"
import { OgTemplate } from "./template"
import { CANVAS } from "./tokens"
import type { OgTemplateProps } from "./template"

export type RenderOgOptions = OgTemplateProps

const WEBP_DATA_URI_PREFIX = "data:image/webp;base64,"

// The SVG rasterizer below leaves a WebP <image> blank without an error, while
// it draws PNG, so a WebP logo goes into the card as lossless PNG.
async function drawableLogo(
  logoDataUri: string | undefined
): Promise<string | undefined> {
  if (!logoDataUri?.startsWith(WEBP_DATA_URI_PREFIX)) return logoDataUri
  const webp = Buffer.from(
    logoDataUri.slice(WEBP_DATA_URI_PREFIX.length),
    "base64"
  )
  const png = await sharp(webp).png().toBuffer()
  return `data:image/png;base64,${png.toString("base64")}`
}

export async function renderOgPng(opts: RenderOgOptions): Promise<Buffer> {
  const fonts = loadOgFonts()
  const logoDataUri = await drawableLogo(opts.logoDataUri)
  const svg = await satori(OgTemplate({ ...opts, logoDataUri }), {
    width: CANVAS.width,
    height: CANVAS.height,
    fonts,
    embedFont: true,
  })
  return sharp(Buffer.from(svg)).png().toBuffer()
}
