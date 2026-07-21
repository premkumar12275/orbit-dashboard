import { X } from 'lucide-react'

interface TagFilterProps {
  tags: string[]
  activeTag: string | null
  onSelect: (tag: string | null) => void
}

export default function TagFilter({ tags, activeTag, onSelect }: TagFilterProps) {
  if (tags.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tags.map((tag) => (
        <button
          key={tag}
          onClick={() => onSelect(activeTag === tag ? null : tag)}
          className={`flex items-center gap-1 text-sm rounded-full px-3 py-1 border transition-colors ${
            activeTag === tag
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-stone-600 border-stone-200 hover:border-indigo-400'
          }`}
        >
          #{tag}
          {activeTag === tag && <X className="w-3 h-3" />}
        </button>
      ))}
    </div>
  )
}
