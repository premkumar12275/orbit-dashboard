import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { ChevronDown, Loader2, RefreshCw, Search, TrendingUp, X } from 'lucide-react'
import { useWatchlist } from '../../hooks/useWatchlist'
import { useQuotes } from '../../hooks/useQuotes'
import { searchStocks } from '../../services/storageService'
import { matchesWords } from '../../utils/search'
import Highlight from '../Highlight'
import IndicesStrip, { INDEX_SYMBOLS } from './IndicesStrip'
import StockDetail from './StockDetail'
import { formatPrice } from './format'
import type { StockQuote, StockSearchResult, WatchlistStock } from '../../types'

interface FinancePageProps {
  user: User
  searchWords: string[]
}

export default function FinancePage({ user, searchWords }: FinancePageProps) {
  const { stocks, loading, error, addStock, removeStock } = useWatchlist(user)
  const symbols = stocks.map((s) => s.symbol)
  // Indices and watchlist share one quotes request per refresh.
  const { quotes, updatedAt, loading: quotesLoading, error: quotesError, refresh } =
    useQuotes([...INDEX_SYMBOLS, ...symbols])

  const visibleStocks = stocks.filter((s) =>
    matchesWords(searchWords, s.symbol, s.name, quotes[s.symbol]?.name ?? null),
  )

  // One open panel at a time — two charts side by side in a narrow column
  // invite comparison the axes don't support.
  const [openSymbol, setOpenSymbol] = useState<string | null>(null)

  return (
    <main className="max-w-3xl mx-auto px-4 py-10 space-y-10">
      <IndicesStrip quotes={quotes} />

      <StockSearch onAdd={addStock} watchedSymbols={symbols} />

      <div className="bg-surface rounded-card shadow-card overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-line-soft">
          <h2 className="flex items-center gap-2 font-display text-xl font-medium tracking-tight">
            <TrendingUp className="w-4 h-4 text-accent" /> Watchlist
          </h2>
          <div className="flex items-center gap-2 text-xs text-subtle">
            {updatedAt && (
              <span>
                Updated{' '}
                {updatedAt.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button
              onClick={refresh}
              disabled={quotesLoading}
              title="Refresh prices"
              className="p-1.5 rounded-full hover:bg-raised text-muted disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${quotesLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-subtle" />
          </div>
        ) : visibleStocks.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-subtle">
            {stocks.length === 0
              ? 'Search for a stock above to build your watchlist.'
              : 'No stocks match your search.'}
          </p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {visibleStocks.map((stock) => (
              <StockRow
                key={stock.id}
                stock={stock}
                quote={quotes[stock.symbol]}
                searchWords={searchWords}
                onRemove={removeStock}
                expanded={openSymbol === stock.symbol}
                onToggle={() =>
                  setOpenSymbol((current) =>
                    current === stock.symbol ? null : stock.symbol,
                  )
                }
              />
            ))}
          </ul>
        )}
      </div>

      {(error || quotesError) && (
        <p className="text-sm text-neg">{error ?? quotesError}</p>
      )}
      <p className="text-xs text-subtle">
        Prices via Yahoo Finance, refreshed every minute. May be delayed by the exchange.
      </p>
    </main>
  )
}

interface StockRowProps {
  stock: WatchlistStock
  quote: StockQuote | undefined
  searchWords: string[]
  onRemove: (id: string) => Promise<boolean>
  expanded: boolean
  onToggle: () => void
}

function StockRow({
  stock,
  quote,
  searchWords,
  onRemove,
  expanded,
  onToggle,
}: StockRowProps) {
  const change =
    quote && quote.previousClose ? quote.price - quote.previousClose : null
  const changePct =
    change !== null && quote?.previousClose ? (change / quote.previousClose) * 100 : null
  const panelId = `stock-detail-${stock.id}`

  return (
    <li className={expanded ? 'bg-raised/40' : undefined}>
      <div className="group flex items-center gap-3 px-4">
        <button
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          className="flex flex-1 min-w-0 items-center gap-3 py-3 text-left"
        >
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-faint transition-transform ${
              expanded ? 'rotate-180 text-accent' : ''
            }`}
          />
          <span className="flex-1 min-w-0">
            <span className="block font-semibold text-sm">
              <Highlight text={stock.symbol} words={searchWords} />
            </span>
            <span className="block text-xs text-subtle truncate">
              <Highlight text={quote?.name ?? stock.name ?? ''} words={searchWords} />
            </span>
          </span>

          {quote ? (
            <span className="text-right shrink-0">
              <span className="block font-medium text-sm tabular-nums">
                {formatPrice(quote.price, quote.currency)}
              </span>
              {changePct !== null && (
                <span
                  className={`inline-block text-xs font-medium tabular-nums rounded-control px-1.5 py-0.5 min-w-16 text-center ${
                    changePct > 0
                      ? 'bg-pos-soft text-pos'
                      : changePct < 0
                        ? 'bg-neg-soft text-neg'
                        : 'bg-canvas text-muted'
                  }`}
                >
                  {changePct > 0 ? '+' : ''}
                  {changePct.toFixed(2)} %
                </span>
              )}
            </span>
          ) : (
            <span className="text-xs text-faint shrink-0">—</span>
          )}
        </button>

        <button
          onClick={() => onRemove(stock.id)}
          title="Remove from watchlist"
          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 shrink-0 p-1 rounded-control text-faint hover:text-neg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {expanded && (
        <div id={panelId}>
          <StockDetail symbol={stock.symbol} quote={quote} />
        </div>
      )}
    </li>
  )
}

interface StockSearchProps {
  onAdd: (symbol: string, name: string | null) => Promise<boolean>
  watchedSymbols: string[]
}

function StockSearch({ onAdd, watchedSymbols }: StockSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<StockSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState(false)
  const debounceRef = useRef<number | undefined>(undefined)

  // Debounced symbol search against the Edge Function.
  useEffect(() => {
    window.clearTimeout(debounceRef.current)
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setOpen(false)
      return
    }
    debounceRef.current = window.setTimeout(async () => {
      setSearching(true)
      const { data } = await searchStocks(trimmed)
      setResults(data?.results ?? [])
      setOpen(true)
      setSearching(false)
    }, 300)
    return () => window.clearTimeout(debounceRef.current)
  }, [query])

  async function handlePick(result: StockSearchResult) {
    setOpen(false)
    setQuery('')
    await onAdd(result.symbol, result.name)
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2 bg-surface rounded-card shadow-card px-4 py-3">
        {searching ? (
          <Loader2 className="w-5 h-5 text-subtle animate-spin shrink-0" />
        ) : (
          <Search className="w-5 h-5 text-subtle shrink-0" />
        )}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Add a stock — search by name or symbol (e.g. Apple, EQNR.OL)…"
          className="flex-1 min-w-0 focus:outline-none text-sm py-1"
        />
      </div>

      {open && results.length > 0 && (
        <ul className="absolute z-20 mt-2 w-full bg-surface rounded-card shadow-card-hover overflow-hidden">
          {results.map((result) => {
            const watched = watchedSymbols.includes(result.symbol)
            return (
              <li key={result.symbol}>
                <button
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handlePick(result)}
                  disabled={watched}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-accent-soft disabled:opacity-50"
                >
                  <span className="font-semibold text-sm w-24 shrink-0">{result.symbol}</span>
                  <span className="flex-1 min-w-0 truncate text-sm text-muted">
                    {result.name}
                  </span>
                  <span className="text-xs text-subtle shrink-0">
                    {watched ? 'Added' : result.exchange}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
