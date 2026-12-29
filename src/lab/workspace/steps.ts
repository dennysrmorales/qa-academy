// Smart paste for "Steps to reproduce": a pasted list becomes one step per line.

/** Numbering and bullets at the start of a line: "1.", "2)", "Step 3:", "-", "*", "•". */
const PREFIX = /^(?:step\s*\d+\s*[:.)-]?\s*|\d+\s*[.)]\s*|[-*•]\s+)/i

/** Split pasted text into steps: one per non-empty line, without numbering or bullets. */
export function splitSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(PREFIX, '').trim())
    .filter(Boolean)
}

/**
 * Steps after pasting `text` into step `index`. Returns null for a single-line paste, which the
 * input handles normally. The pasted lines replace an empty step, or go after a filled one, and
 * leftover empty steps are dropped (at least one step always remains).
 */
export function pasteSteps(steps: string[], index: number, text: string): string[] | null {
  const lines = splitSteps(text)
  if (lines.length < 2) return null
  const here = steps[index]?.trim() ? [steps[index]] : []
  const next = [...steps.slice(0, index), ...here, ...lines, ...steps.slice(index + 1)].filter((s) => s.trim())
  return next.length ? next : ['']
}
