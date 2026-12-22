// Board prep: a prompt on the page to install a security program. Korean
// banking and payment sites lay such a prompt over the page at the same
// address, and the collector would count the prompt's colours and type as the
// brand's. A page showing one is kept out of the brand's values: its record is
// not written and the marker lists it apart from the finished pages
// (`plan.ts`).
//
// Read line by line from the page's visible text, as `access.ts` reads it for
// an access notice. A line counts when it names a program and asks for it to
// be installed, or says it is not installed. Naming the programs alone is not
// a prompt: bank footers and menus carry "보안프로그램 설치" as a link on every
// page, and the page beside it is the brand's. An app download banner names
// an app, not a program, and passes. Whether the prompt covers the page or
// sits in it is not told apart; either way the screen is the installer's.

const PROGRAM =
  /보안|프로그램|모듈|플러그인|키보드|인증서|TouchEn|AnySign|nProtect|Veraport|IPinside|Delfino|CrossEX|MagicLine/i
// A need or a lack said away (필요 없이, 필요하지 않습니다, 설치되지 않아도) is
// the brand's own promise that nothing is installed, not a prompt.
const ASKS =
  /설치\s*(?:가|를)?\s*(?:해\s*주|하여\s*주|해야|하셔야|하십시오|하세요|하시기|하신\s*후|한\s*후|후\s*이용|가?\s*필요(?!\s*(?:없|하지\s*않|치\s*않))|(?:되어\s*있지|되지)\s*않(?!아도|더라도))/
const PROGRAM_EN = /\b(?:security|plug-?ins?|programs?|modules?)\b/i
const ASKS_EN =
  /\b(?:please install|must be installed|is not installed|are not installed|install (?:the|our|a|this))\b/i

/** The first line of `text` that asks for a security program, or null. */
export function installNotice(text: string): string | null {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (PROGRAM_EN.test(line) && ASKS_EN.test(line)) return line
    if (PROGRAM.test(line) && ASKS.test(line)) return line
  }
  return null
}
