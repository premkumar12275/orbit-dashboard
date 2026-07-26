import { useState } from 'react'
import { ExternalLink, Loader2, Newspaper, RefreshCw } from 'lucide-react'
import { useNews } from '../hooks/useNews'
import { matchesWords } from '../utils/search'
import Highlight from './Highlight'
import type { NewsCategory } from '../types'

interface NewsPageProps {
  searchWords: string[]
}

const CATEGORIES: { value: NewsCategory; label: string }[] = [
  { value: 'top', label: 'Top stories' },
  { value: 'world', label: 'World' },
  { value: 'business', label: 'Business' },
  { value: 'technology', label: 'Technology' },
  { value: 'science', label: 'Science' },
  { value: 'sports', label: 'Sports' },
  { value: 'health', label: 'Health' },
]

export function relativeTime(iso: string, now = new Date()): string {
  const then = new Date(iso)
  if (isNaN(then.getTime())) return ''
  const minutes = Math.max(0, Math.round((now.getTime() - then.getTime()) / 60_000))
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

export default function NewsPage({ searchWords }: NewsPageProps) {
  const [category, setCategory] = useState<NewsCategory>('top')
  const { articles, loading, error, refresh } = useNews(category)

  const visible = articles.filter((a) => matchesWords(searchWords, a.title, a.source))

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setCategory(value)}
            className={`rounded-full px-3 py-1 text-sm font-medium border transition-colors ${
              category === value
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-stone-600 border-stone-200 hover:border-indigo-400'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          onClick={refresh}
          disabled={loading}
          title="Refresh news"
          className="ml-auto p-2 rounded-full hover:bg-stone-200 text-stone-500 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
          </div>
        ) : visible.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-stone-400">
            <Newspaper className="w-10 h-10 mx-auto mb-2 text-stone-300" />
            {articles.length === 0 ? 'No news right now.' : 'No headlines match your search.'}
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {visible.map((article) => (
              <li key={article.link}>
                <a
                  href={article.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-3 px-4 py-3 hover:bg-stone-50"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium leading-snug text-stone-800 group-hover:text-indigo-700 break-words">
                      <Highlight text={article.title} words={searchWords} />
                    </p>
                    <p className="text-xs text-stone-400 mt-0.5">
                      <Highlight text={article.source} words={searchWords} />
                      {article.publishedAt && ` · ${relativeTime(article.publishedAt)}`}
                    </p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 mt-1 shrink-0 text-stone-300 group-hover:text-indigo-400" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-stone-400">Headlines via Google News.</p>
    </main>
  )
}
