function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface HighlightProps {
  text: string
  words: string[]
}

// Wraps occurrences of any search word in <mark>. The single capturing
// group makes split() return matches at odd indices.
export default function Highlight({ text, words }: HighlightProps) {
  if (words.length === 0 || !text) return <>{text}</>
  const pattern = new RegExp(`(${words.map(escapeRegExp).join('|')})`, 'gi')
  const parts = text.split(pattern)
  if (parts.length === 1) return <>{text}</>
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-warn-soft text-inherit rounded-control">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}
