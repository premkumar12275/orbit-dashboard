import { useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Loader2 } from 'lucide-react'
import { useItems } from '../hooks/useItems'
import { groupItems } from '../utils/groups'
import SaveBar from './SaveBar'
import TagFilter from './TagFilter'
import ItemGrid from './ItemGrid'

interface LinksPageProps {
  user: User
  searchWords: string[]
}

export default function LinksPage({ user, searchWords }: LinksPageProps) {
  const { items, loading, error, saveItem, editItem, removeItem } = useItems(user)
  const [activeTag, setActiveTag] = useState<string | null>(null)

  const allTags = useMemo(
    () => [...new Set(items.flatMap((i) => i.tags))].sort(),
    [items],
  )

  const visibleItems = useMemo(() => {
    // Every search word must match somewhere (title, description, url,
    // domain, or a tag) — words can hit different fields in any order.
    return items.filter((item) => {
      if (activeTag && !item.tags.includes(activeTag)) return false
      if (searchWords.length === 0) return true
      const haystack = [item.title, item.description, item.url, item.domain, ...item.tags]
        .filter((field): field is string => Boolean(field))
        .map((field) => field.toLowerCase())
      return searchWords.every((word) => haystack.some((field) => field.includes(word)))
    })
  }, [items, searchWords, activeTag])

  const sections = useMemo(() => groupItems(visibleItems), [visibleItems])

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <SaveBar onSave={saveItem} />
      <TagFilter tags={allTags} activeTag={activeTag} onSelect={setActiveTag} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
        </div>
      ) : (
        <ItemGrid
          sections={sections}
          searchWords={searchWords}
          hasFilters={searchWords.length > 0 || activeTag !== null}
          onEdit={editItem}
          onDelete={removeItem}
          onTagClick={setActiveTag}
        />
      )}
    </main>
  )
}
