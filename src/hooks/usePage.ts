import { useEffect, useState } from 'react'

// Hash-based navigation ('#/planner' etc.) — gives back/forward and
// bookmarkable pages without a router dependency or Vercel rewrites.
// 'profile' is reachable from the header identity button rather than the nav.
export type Page = 'home' | 'planner' | 'finance' | 'links' | 'news' | 'profile'

const HASH_TO_PAGE: Record<string, Page> = {
  '#/planner': 'planner',
  '#/finance': 'finance',
  '#/links': 'links',
  '#/news': 'news',
  '#/profile': 'profile',
}

function parseHash(): Page {
  return HASH_TO_PAGE[window.location.hash] ?? 'home'
}

export function usePage(): [Page, (page: Page) => void] {
  const [page, setPage] = useState<Page>(parseHash)

  useEffect(() => {
    const onHashChange = () => setPage(parseHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = (next: Page) => {
    window.location.hash = next === 'home' ? '#/' : `#/${next}`
  }

  return [page, navigate]
}
