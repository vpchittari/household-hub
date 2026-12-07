/**
 * Turns a pasted shopping list into items:
 *   "2 salmon", "salmon x2", "Salmon ×2", "2x salmon", "salmon (2)"  -> Salmon, 2
 *   "- milk", "• eggs", "[ ] bread", "☐ tea", "1. chips"             -> one each
 * Blank lines are skipped.
 */
export function parseGroceryLine(line: string): { name: string; count: number } | null {
  let text = line
    .trim()
    .replace(/^(?:[-*•·◦▪–—☐☑✓✔]|\[[ xX]?\]|\d+[.)](?=\s))\s*/u, '') // bullets, checkboxes, "1." numbering
    .trim()
  if (!text) return null

  let count = 1
  const patterns: RegExp[] = [
    /^(\d{1,2})\s*[x×]?\s+(.+)$/i, // "2 salmon", "2x salmon"
    /^(.+?)\s*[x×]\s*(\d{1,2})$/i, // "salmon x2"
    /^(.+?)\s*\((\d{1,2})\)$/, // "salmon (2)"
  ]
  for (const [i, re] of patterns.entries()) {
    const m = text.match(re)
    if (m) {
      const [n, name] = i === 0 ? [m[1], m[2]] : [m[2], m[1]]
      count = Math.min(99, Math.max(1, Number(n)))
      text = name.trim()
      break
    }
  }
  if (!text) return null
  return { name: text.charAt(0).toUpperCase() + text.slice(1), count }
}

export function parseGroceryList(text: string): { name: string; count: number }[] {
  return text
    .split(/\r?\n|,(?![^(]*\))/) // new lines, or commas ("milk, eggs, bread")
    .map(parseGroceryLine)
    .filter((x): x is { name: string; count: number } => x !== null)
}
