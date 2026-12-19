// Names in a preview that more than one reader of it goes by: the preview
// validator's modules (`preview-validator*.ts`) and the preview standard
// (`preview-standard.ts`). Why each one is what it is stays with the rule that
// asks for it, in the validator.

/** The shared runtime stylesheet every preview links. */
export const TOKENS_CSS_HREF = "/preview/_runtime/tokens.css"

/** The shared script every preview loads, and the only script it may run. */
export const IFRAME_JS_SRC = "/preview/_runtime/iframe.js"

/** The frame's stylesheet (ADR 0017), beside the shared tokens and script. */
export const FRAME_CSS_HREF = "/preview/_runtime/frame.css"

/** The strip at the top that says the catalog is affiliated with no brand. */
export const DISCLAIMER_CLASS = "catalog-disclaimer"

/** The catalog's own attribution line, as against a display sample. */
export const ATTRIBUTION_CLASS = "catalog-attribution"
