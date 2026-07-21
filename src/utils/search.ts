// Shared search predicate: every word must appear in at least one of the
// given fields (words can hit different fields in any order).
export function matchesWords(words: string[], ...fields: (string | null)[]): boolean {
  if (words.length === 0) return true
  const lower = fields
    .filter((f): f is string => Boolean(f))
    .map((f) => f.toLowerCase())
  return words.every((word) => lower.some((field) => field.includes(word)))
}
