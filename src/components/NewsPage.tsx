import { useMemo, useState } from 'react'
import { ExternalLink, Loader2, Newspaper, RefreshCw } from 'lucide-react'
import { useNews } from '../hooks/useNews'
import { matchesWords } from '../utils/search'
import { getFaviconUrl } from '../utils/links'
import Highlight from './Highlight'
import type { NewsArticle, NewsCategory } from '../types'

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

  const visible = articles.filter((a) =>
    matchesWords(searchWords, a.title, a.source, a.summary ?? null),
  )

  // The publisher mark only carries information when the list actually mixes
  // publishers. Google News aggregates dozens; the BBC fallback is a single
  // masthead, where the same icon down every row is noise.
  const showFavicons = useMemo(
    () => new Set(visible.map((a) => a.source)).size > 1,
    [visible],
  )

  // The first headline runs as a lead — larger, with its summary and image
  // where the feed provides them. Everything after it stays a scannable list.
  const [lead, ...rest] = visible

  return (
    <main className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setCategory(value)}
            className={`rounded-full px-3 py-1 text-sm font-medium border transition-colors ${
              category === value
                ? 'bg-accent text-on-accent border-accent'
                : 'bg-surface text-muted border-line hover:border-accent-light'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          onClick={refresh}
          disabled={loading}
          title="Refresh news"
          className="ml-auto p-2 rounded-full hover:bg-raised text-muted disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="bg-surface rounded-card shadow-card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-subtle" />
          </div>
        ) : visible.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-subtle">
            <Newspaper className="w-10 h-10 mx-auto mb-2 text-faint" />
            {articles.length === 0 ? 'No news right now.' : 'No headlines match your search.'}
          </p>
        ) : (
          <ul className="divide-y divide-line-soft">
            <li>
              <LeadStory article={lead} words={searchWords} showFavicon={showFavicons} />
            </li>
            {rest.map((article) => (
              <li key={article.link}>
                <HeadlineRow article={article} words={searchWords} showFavicon={showFavicons} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="text-sm text-neg">{error}</p>}
      <p className="text-xs text-subtle">Headlines via Google News, with BBC as fallback.</p>
    </main>
  )
}

interface ArticleProps {
  article: NewsArticle
  words: string[]
  showFavicon: boolean
}

// Publisher favicon, derived from the homepage URL the feed supplied. Renders
// nothing when the feed gave us no URL, and removes itself if the icon 404s,
// so a missing mark never leaves a broken-image box in the row.
function SourceMark({ article, className }: { article: NewsArticle; className: string }) {
  const src = article.sourceUrl ? getFaviconUrl(article.sourceUrl) : null
  if (!src) return null
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={`${className} rounded-control shrink-0`}
      onError={(e) => {
        e.currentTarget.hidden = true
      }}
    />
  )
}

function SourceLine({ article, words }: { article: NewsArticle; words: string[] }) {
  return (
    <span className="truncate">
      <Highlight text={article.source} words={words} />
      {article.publishedAt && ` · ${relativeTime(article.publishedAt)}`}
    </span>
  )
}

// The lead: display-face headline, plus summary and image on feeds that carry
// them. Both are optional and the layout closes up cleanly without them.
function LeadStory({ article, words, showFavicon }: ArticleProps) {
  return (
    <a
      href={article.link}
      target="_blank"
      rel="noopener noreferrer"
      className="group block px-6 py-5 hover:bg-raised"
    >
      <div className="flex gap-5">
        {article.imageUrl && (
          <img
            src={article.imageUrl}
            alt=""
            loading="lazy"
            className="hidden sm:block w-40 aspect-video object-cover rounded-card shrink-0"
            onError={(e) => {
              e.currentTarget.hidden = true
            }}
          />
        )}
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-2xl font-normal leading-tight text-ink group-hover:text-accent-strong break-words">
            <Highlight text={article.title} words={words} />
          </h3>
          {article.summary && (
            <p className="text-sm text-muted leading-snug mt-2 line-clamp-2 break-words">
              <Highlight text={article.summary} words={words} />
            </p>
          )}
          <p className="mt-2.5 flex items-center gap-1.5 min-w-0 text-xs text-subtle">
            {showFavicon && <SourceMark article={article} className="w-4 h-4" />}
            <SourceLine article={article} words={words} />
          </p>
        </div>
      </div>
    </a>
  )
}

function HeadlineRow({ article, words, showFavicon }: ArticleProps) {
  return (
    <a
      href={article.link}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start gap-3 px-6 py-3 hover:bg-raised"
    >
      {showFavicon && <SourceMark article={article} className="w-4 h-4 mt-0.5" />}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium leading-snug text-ink group-hover:text-accent-strong break-words">
          <Highlight text={article.title} words={words} />
        </p>
        <p className="mt-0.5 flex text-xs text-subtle">
          <SourceLine article={article} words={words} />
        </p>
      </div>
      <ExternalLink className="w-3.5 h-3.5 mt-1 shrink-0 text-faint group-hover:text-accent-light" />
    </a>
  )
}
