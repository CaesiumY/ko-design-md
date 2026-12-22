// One file per icon: the package entry loads every Phosphor icon in dev and tests.
import { BookOpenIcon as BookOpen } from "@phosphor-icons/react/dist/ssr/BookOpen"
import { CaretDownIcon as CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown"
import { CheckIcon as Check } from "@phosphor-icons/react/dist/ssr/Check"
import { CopyIcon as Copy } from "@phosphor-icons/react/dist/ssr/Copy"
import { DownloadSimpleIcon as DownloadSimple } from "@phosphor-icons/react/dist/ssr/DownloadSimple"
import { GithubLogoIcon as GithubLogo } from "@phosphor-icons/react/dist/ssr/GithubLogo"
import { MagnifyingGlassIcon as MagnifyingGlass } from "@phosphor-icons/react/dist/ssr/MagnifyingGlass"
import { MoonIcon as Moon } from "@phosphor-icons/react/dist/ssr/Moon"
import { PlusIcon as Plus } from "@phosphor-icons/react/dist/ssr/Plus"
import { SunIcon as Sun } from "@phosphor-icons/react/dist/ssr/Sun"
import { XIcon as X } from "@phosphor-icons/react/dist/ssr/X"
import type { Icon, IconWeight } from "@phosphor-icons/react/dist/lib/types"

// Hidden from screen readers: every caller pairs the icon with text or an aria-label.
function siteIcon(PhosphorIcon: Icon, weight: IconWeight = "bold") {
  return function SiteIcon({ className }: { className?: string }) {
    return <PhosphorIcon weight={weight} className={className} aria-hidden />
  }
}

export const BookIcon = siteIcon(BookOpen)
export const CaretDownIcon = siteIcon(CaretDown)
export const CheckIcon = siteIcon(Check)
export const CloseIcon = siteIcon(X)
export const CopyIcon = siteIcon(Copy)
export const DownloadIcon = siteIcon(DownloadSimple)
export const MoonIcon = siteIcon(Moon)
export const PlusIcon = siteIcon(Plus)
export const SearchIcon = siteIcon(MagnifyingGlass)
export const SunIcon = siteIcon(Sun)
// The outline does not read as GitHub at 16px.
export const GithubMark = siteIcon(GithubLogo, "fill")
