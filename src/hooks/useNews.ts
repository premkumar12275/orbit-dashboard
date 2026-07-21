import { useCallback, useEffect, useState } from 'react'
import { fetchNews } from '../services/storageService'
import type { NewsArticle, NewsCategory } from '../types'

// Stale-while-revalidate: cached headlines paint instantly (from
// localStorage, surviving reloads); if the cache is older than FRESH_MS we
// refetch quietly in the background and update in place.
const FRESH_MS = 5 * 60_000

interface CachedNews {
  articles: NewsArticle[]
  fetchedAt: number
}

function cacheKey(category: NewsCategory): string {
  return `news-cache-${category}`
}

function readCache(category: NewsCategory): CachedNews | null {
  try {
    const raw = localStorage.getItem(cacheKey(category))
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedNews
    return Array.isArray(parsed.articles) ? parsed : null
  } catch {
    return null
  }
}

function writeCache(category: NewsCategory, articles: NewsArticle[]) {
  try {
    localStorage.setItem(
      cacheKey(category),
      JSON.stringify({ articles, fetchedAt: Date.now() } satisfies CachedNews),
    )
  } catch {
    // Storage full or unavailable — caching is best-effort.
  }
}

export function useNews(category: NewsCategory) {
  const [articles, setArticles] = useState<NewsArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (force: boolean) => {
      const cached = readCache(category)
      if (cached) {
        setArticles(cached.articles)
        setLoading(false)
        if (!force && Date.now() - cached.fetchedAt < FRESH_MS) return
      } else {
        setArticles([])
        setLoading(true)
      }

      const { data, error } = await fetchNews(category)
      if (error || !data) {
        // With cached content on screen a failed refresh is invisible noise;
        // only surface the error when there's nothing to show.
        if (!cached) setError('Could not fetch news — is the fetch-news function deployed?')
      } else {
        setError(null)
        setArticles(data.articles)
        writeCache(category, data.articles)
      }
      setLoading(false)
    },
    [category],
  )

  useEffect(() => {
    load(false)
  }, [load])

  const refresh = useCallback(() => load(true), [load])

  return { articles, loading, error, refresh }
}
