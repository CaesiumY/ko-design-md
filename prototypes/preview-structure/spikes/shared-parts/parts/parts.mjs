// Shared demo parts. Every brand gets exactly this markup; only the inputs
// (texts, which variants/sizes/states, which part) and the CSS differ.
//
// A themed text T is either a string or { light, dark } — the dark half ships as
// <template data-theme-variant="dark"> exactly like today's previews, and the
// shared runtime (_runtime/iframe.js) swaps it.

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/** One element carrying a themed text. */
export function themed(tag, cls, t, attrs = "") {
  if (t == null) return ""
  const open = `<${tag} class="${cls}"${attrs}>`
  if (typeof t === "string") return `${open}${esc(t)}</${tag}>`
  return (
    `${open}${esc(t.light)}</${tag}>` +
    `<template data-theme-variant="dark" data-theme-op="swap">${open}${esc(t.dark)}</${tag}></template>`
  )
}

const attr = (name, v) => (v == null || v === false ? "" : v === true ? ` ${name}` : ` ${name}="${esc(v)}"`)

// ---------- parts ----------

export function button(p, icons) {
  const icon = p.icon ? `<span class="pb-icon" aria-hidden="true">${icons[p.icon]}</span>` : ""
  const text = p.text != null ? esc(p.text) : ""
  const trail = p.trail ? `<span class="pb-trail">${esc(p.trail)}</span>` : ""
  return (
    `<button type="button" class="pb"${attr("data-variant", p.variant)}${attr("data-size", p.size)}` +
    `${attr("data-state", p.state)}${attr("disabled", p.state === "disabled")}${attr("aria-label", p.ariaLabel)}>` +
    `${icon}${text}${trail}</button>`
  )
}

export function field(p, icons = {}) {
  const hid = p.helper ? `${p.id}-h` : null
  const common =
    `class="pf-input" id="${esc(p.id)}"${attr("disabled", p.state === "disabled")}` +
    `${attr("aria-invalid", p.state === "error" ? "true" : null)}${attr("aria-describedby", hid)}`
  let control
  if (p.input === "select") {
    control = `<select ${common}>${p.options.map((o) => `<option>${esc(o)}</option>`).join("")}</select>`
  } else if (p.input === "textarea") {
    control = `<textarea ${common}${attr("placeholder", p.placeholder)}>${esc(p.value ?? "")}</textarea>`
  } else {
    control = `<input ${common} type="text"${attr("placeholder", p.placeholder)}${attr("value", p.value)}>`
  }
  const req = p.required ? `<span class="pf-req" aria-hidden="true">*</span>` : ""
  // optional slots: a leading affix icon and a character count beside the helper
  const affix = p.lead ? `<span class="pf-affix" aria-hidden="true">${icons[p.lead]}</span>` : ""
  return (
    `<div class="pf"${attr("data-state", p.state)}${attr("data-size", p.size)}${attr("data-lead", !!p.lead)}>` +
    `<label class="pf-label" for="${esc(p.id)}">${esc(p.label)}${req}</label>${control}${affix}` +
    (p.helper ? `<p class="pf-helper" id="${hid}">${esc(p.helper)}</p>` : "") +
    (p.count != null ? `<span class="pf-count">${esc(p.count)}</span>` : "") +
    `</div>`
  )
}

export function search(p, icons) {
  return (
    `<div class="ps"${attr("data-state", p.state)}>` +
    (p.icon === false ? "" : `<span class="ps-icon" aria-hidden="true">${icons[p.icon ?? "search"]}</span>`) +
    `<input class="ps-input" type="text"${attr("placeholder", p.placeholder)}${attr("value", p.value)}${attr("aria-label", p.ariaLabel)}>` +
    (p.caret ? `<span class="ps-caret" aria-hidden="true"></span>` : "") +
    (p.clear ? `<span class="ps-clear" aria-hidden="true">×</span>` : "") +
    `</div>`
  )
}

/** Text input with one action button beside it (chat input and the like). */
export function action(p) {
  return (
    `<div class="pa"${attr("data-state", p.state)}>` +
    `<input class="pa-input" type="text"${attr("placeholder", p.placeholder)}${attr("value", p.value)}${attr("aria-label", p.ariaLabel)}>` +
    `<button type="button" class="pa-btn">${esc(p.button)}</button></div>`
  )
}

/** checkbox, radio, switch: a real input plus a drawn box. */
export function check(p) {
  const type = p.kind === "radio" ? "radio" : "checkbox"
  return (
    `<label class="pk" data-kind="${p.kind}"${attr("data-size", p.size)}${attr("data-state", p.state)}>` +
    `<input class="pk-input" type="${type}"${attr("role", p.kind === "switch" ? "switch" : null)}` +
    `${attr("name", p.name)}${attr("checked", !!p.checked)}${attr("disabled", p.state === "disabled")}>` +
    `<span class="pk-box" aria-hidden="true"></span><span class="pk-text">${esc(p.text)}</span></label>`
  )
}

/** One-choice or many-choice group: segmented, tabs, chips. */
export function group(p, icons) {
  const multi = !!p.multi
  const role = p.kind === "tabs" ? "tablist" : multi ? "group" : "radiogroup"
  const itemRole = p.kind === "tabs" ? "tab" : multi ? null : "radio"
  const stateAttr = p.kind === "tabs" ? "aria-selected" : multi ? "aria-pressed" : "aria-checked"
  const items = p.items
    .map((it) => {
      const lead = it.lead ? `<span class="pg-lead" aria-hidden="true">${icons[it.lead]}</span>` : ""
      const count = it.count != null ? `<span class="pg-count">${esc(it.count)}</span>` : ""
      const trail = it.trail ? `<span class="pg-trail">${esc(it.trail)}</span>` : ""
      return (
        `<button type="button" class="pg-item"${attr("role", itemRole)} ${stateAttr}="${it.on ? "true" : "false"}"` +
        `${attr("data-on", !!it.on)}${attr("data-variant", it.variant)}${attr("data-size", it.size)}${attr("data-state", it.state)}>` +
        `${lead}${esc(it.text)}${count}${trail}</button>`
      )
    })
    .join("")
  return `<div class="pg" data-kind="${p.kind}"${attr("data-variant", p.variant)} role="${role}"${attr("aria-label", p.ariaLabel)}>${items}</div>`
}

const PARTS = { button, field, search, action, check, group }

// ---------- frame: zone > cell > row > item ----------

function item(it, icons) {
  const render = PARTS[it.part]
  if (!render) throw new Error(`unknown part ${it.part}`)
  return `<div class="pc-item">${themed("span", "pc-item-k", it.stateLabel)}${render(it, icons)}</div>`
}

export function cell(c, icons, extras) {
  const rows = (c.rows ?? [])
    .map(
      (r) =>
        `<div class="pc-row">${themed("p", "pc-row-k", r.label)}` +
        `<div class="pc-items">${r.items.map((it) => item(it, icons)).join("")}</div></div>`,
    )
    .join("")
  const specs = c.specs || c.hint
    ? `<div class="pc-specs">${(c.specs ?? []).map((s) => themed("span", "pc-spec", s)).join("")}` +
      `${themed("span", "pc-hint", c.hint)}</div>`
    : ""
  const extra = c.extra ? extras[c.extra] : ""
  return (
    `<div class="pc" data-cell="${c.id}"${attr("data-wide", !!c.wide)}>` +
    themed("p", "pc-k", c.label) +
    themed("p", "pc-note", c.note) +
    (c.dummy ? `<p class="catalog-dummy">${esc(c.dummy)}</p>` : "") +
    extra +
    `<div class="pc-rows">${rows}</div>${specs}</div>`
  )
}

export function zone(z, icons, extras) {
  return (
    `<section class="pz" id="z-${z.id}" aria-labelledby="z-${z.id}-h"><div class="pz-in">` +
    `<h2 class="pz-h" id="z-${z.id}-h">${esc(z.title)}</h2>` +
    `<div class="pz-cells">${z.cells.map((c) => cell(c, icons, extras)).join("\n")}</div></div></section>`
  )
}
