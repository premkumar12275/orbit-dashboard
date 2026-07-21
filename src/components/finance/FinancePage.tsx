import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Loader2, RefreshCw, Search, TrendingUp, X } from 'lucide-react'
import { useWatchlist } from '../../hooks/useWatchlist'
import { useQuotes } from '../../hooks/useQuotes'
import { searchStocks } from '../../services/storageService'
import { matchesWords } from '../../utils/search'
import Highlight from '../Highlight'
import IndicesStrip, { INDEX_SYMBOLS } from './IndicesStrip'
import type { StockQuote, StockSearchResult, WatchlistStock } from '../../types'

interface FinancePageProps {
  user: User
  searchWords: string[]
}

function formatPrice(price: number, currency: string | null): string {
  if (!currency) return price.toFixed(2)
  try {
    return new Intl.NumberFormat('nb-NO', { style: 'currency', currency }).format(price)
  } catch {
    return `${price.toFixed(2)} ${currency}`
  }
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

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <IndicesStrip quotes={quotes} />

      <StockSearch onAdd={addStock} watchedSymbols={symbols} />

      <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100">
          <h2 className="flex items-center gap-2 font-semibold">
            <TrendingUp className="w-4 h-4 text-indigo-600" /> Watchlist
          </h2>
          <div className="flex items-center gap-2 text-xs text-stone-400">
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
              className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${quotesLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
          </div>
        ) : visibleStocks.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-stone-400">
            {stocks.length === 0
              ? 'Search for a stock above to build your watchlist.'
              : 'No stocks match your search.'}
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {visibleStocks.map((stock) => (
              <StockRow
                key={stock.id}
                stock={stock}
                quote={quotes[stock.symbol]}
                searchWords={searchWords}
                onRemove={removeStock}
              />
            ))}
          </ul>
        )}
      </div>

      {(error || quotesError) && (
        <p className="text-sm text-red-600">{error ?? quotesError}</p>
      )}
      <p className="text-xs text-stone-400">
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
}

function StockRow({ stock, quote, searchWords, onRemove }: StockRowProps) {
  const change =
    quote && quote.previousClose ? quote.price - quote.previousClose : null
  const changePct =
    change !== null && quote?.previousClose ? (change / quote.previousClose) * 100 : null

  return (
    <li className="group flex items-center gap-3 px-4 py-3">
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">
          <Highlight text={stock.symbol} words={searchWords} />
        </p>
        <p className="text-xs text-stone-400 truncate">
          <Highlight text={quote?.name ?? stock.name ?? ''} words={searchWords} />
        </p>
      </div>

      {quote ? (
        <div className="text-right shrink-0">
          <p className="font-medium text-sm tabular-nums">
            {formatPrice(quote.price, quote.currency)}
          </p>
          {changePct !== null && (
            <span
              className={`inline-block text-xs font-medium tabular-nums rounded-md px-1.5 py-0.5 min-w-16 text-center ${
                changePct > 0
                  ? 'bg-emerald-100 text-emerald-700'
                  : changePct < 0
                    ? 'bg-red-100 text-red-700'
                    : 'bg-stone-100 text-stone-500'
              }`}
            >
              {changePct > 0 ? '+' : ''}
              {changePct.toFixed(2)} %
            </span>
          )}
        </div>
      ) : (
        <span className="text-xs text-stone-300 shrink-0">—</span>
      )}

      <button
        onClick={() => onRemove(stock.id)}
        title="Remove from watchlist"
        className="opacity-0 group-hover:opacity-100 shrink-0 p-1 rounded text-stone-300 hover:text-red-600"
      >
        <X className="w-4 h-4" />
      </button>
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
      <div className="flex items-center gap-2 bg-white rounded-2xl shadow-sm border border-stone-200 px-4 py-3">
        {searching ? (
          <Loader2 className="w-5 h-5 text-stone-400 animate-spin shrink-0" />
        ) : (
          <Search className="w-5 h-5 text-stone-400 shrink-0" />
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
        <ul className="absolute z-20 mt-2 w-full bg-white rounded-xl shadow-lg border border-stone-200 overflow-hidden">
          {results.map((result) => {
            const watched = watchedSymbols.includes(result.symbol)
            return (
              <li key={result.symbol}>
                <button
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handlePick(result)}
                  disabled={watched}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-indigo-50 disabled:opacity-50"
                >
                  <span className="font-semibold text-sm w-24 shrink-0">{result.symbol}</span>
                  <span className="flex-1 min-w-0 truncate text-sm text-stone-600">
                    {result.name}
                  </span>
                  <span className="text-xs text-stone-400 shrink-0">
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
