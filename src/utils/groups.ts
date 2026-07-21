// Grouping of items into visual sections for the dashboard grid.
import type { Item } from '../types'

export interface ItemSection {
  key: string
  label: string
  items: Item[]
}

const YOUTUBE_KEY = '__youtube__'
const OTHER_KEY = '__other__'

function labelForDomain(domain: string): string {
  const base = domain.split('.')[0]
  return base.charAt(0).toUpperCase() + base.slice(1)
}

// Sections: all YouTube videos together, then one section per domain
// (largest first). Domains with a single item collapse into "Other links"
// so the grid doesn't fragment into one-card sections.
export function groupItems(items: Item[]): ItemSection[] {
  const groups = new Map<string, Item[]>()
  for (const item of items) {
    const key = item.kind === 'youtube' ? YOUTUBE_KEY : item.domain || OTHER_KEY
    const list = groups.get(key)
    if (list) list.push(item)
    else groups.set(key, [item])
  }

  const sections: ItemSection[] = []
  const other: Item[] = []
  for (const [key, list] of groups) {
    if (key === YOUTUBE_KEY) {
      sections.push({ key, label: 'YouTube', items: list })
    } else if (key === OTHER_KEY || list.length < 2) {
      other.push(...list)
    } else {
      sections.push({ key, label: labelForDomain(key), items: list })
    }
  }

  sections.sort(
    (a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label),
  )
  if (other.length > 0) {
    other.sort((a, b) => b.created_at.localeCompare(a.created_at))
    sections.push({ key: OTHER_KEY, label: 'Other links', items: other })
  }
  return sections
}
