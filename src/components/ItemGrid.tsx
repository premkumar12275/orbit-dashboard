import { useState } from 'react'
import { ChevronDown, ChevronUp, Inbox, SearchX } from 'lucide-react'
import ItemCard from './ItemCard'
import type { ItemSection } from '../utils/groups'
import type { NewItem } from '../types'
import type { SaveResult } from '../hooks/useItems'

// How many cards a section shows before collapsing behind "Show all".
const SECTION_PREVIEW_COUNT = 3

interface ItemGridProps {
  sections: ItemSection[]
  searchWords: string[]
  hasFilters: boolean
  onEdit: (id: string, changes: Partial<NewItem>) => Promise<SaveResult>
  onDelete: (id: string) => void
  onTagClick: (tag: string) => void
}

export default function ItemGrid({
  sections,
  searchWords,
  hasFilters,
  onEdit,
  onDelete,
  onTagClick,
}: ItemGridProps) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set())

  function toggleExpanded(key: string) {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  if (sections.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-stone-400">
        {hasFilters ? (
          <>
            <SearchX className="w-10 h-10" />
            <p>Nothing matches your search.</p>
          </>
        ) : (
          <>
            <Inbox className="w-10 h-10" />
            <p>Nothing here yet. Paste a link above to start collecting.</p>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {sections.map((section) => {
        const expanded = expandedKeys.has(section.key)
        const visibleItems = expanded
          ? section.items
          : section.items.slice(0, SECTION_PREVIEW_COUNT)
        const hiddenCount = section.items.length - visibleItems.length

        return (
          <section key={section.key}>
            <h2 className="flex items-baseline gap-2 mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">
              {section.label}
              <span className="text-xs font-normal text-stone-400">
                {section.items.length}
              </span>
            </h2>
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
              {visibleItems.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  searchWords={searchWords}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onTagClick={onTagClick}
                />
              ))}
            </div>
            {(hiddenCount > 0 || expanded) && (
              <button
                onClick={() => toggleExpanded(section.key)}
                className="flex items-center gap-1 mx-auto text-sm text-indigo-600 hover:text-indigo-800 font-medium"
              >
                {expanded ? (
                  <>
                    <ChevronUp className="w-4 h-4" /> Show less
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" /> Show all {section.items.length}
                  </>
                )}
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}
