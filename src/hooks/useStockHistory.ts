import { useEffect, useRef, useState } from 'react'
import { fetchStockHistory } from '../services/storageService'
import type { StockHistory, StockRange } from '../types'

// Series older than this are refetched rather than served from the in-memory
// cache; it matches the quote refresh interval so an intraday chart never
// disagrees with the price shown above it.
const CACHE_TTL_MS = 60_000

interface Cached {
  history: StockHistory
  at: number
}

/**
 * Price history for one symbol at one range. Pass `null` to fetch nothing.
 *
 * Ranges already loaded come back from cache instantly, and switching range
 * keeps the previous series on screen while the next one loads — the chart
 * dims rather than collapsing to a skeleton. Switching *symbol* clears
 * immediately, since showing one company's line under another's name would be
 * worse than showing nothing.
 */
export function useStockHistory(symbol: string | null, range: StockRange) {
  const [history, setHistory] = useState<StockHistory | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cache = useRef(new Map<string, Cached>())

  useEffect(() => {
    if (!symbol) {
      setHistory(null)
      setError(null)
      setLoading(false)
      return
    }

    const key = `${symbol}|${range}`
    const cached = cache.current.get(key)
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      setHistory(cached.history)
      setError(null)
      setLoading(false)
      return
    }

    setHistory((prev) => (prev && prev.symbol === symbol ? prev : null))
    setLoading(true)

    let cancelled = false
    fetchStockHistory(symbol, range).then(({ data, error: fetchError }) => {
      if (cancelled) return
      if (fetchError || !data?.history) {
        setError('Could not load history — is the fetch-quotes function deployed?')
      } else {
        cache.current.set(key, { history: data.history, at: Date.now() })
        setHistory(data.history)
        setError(null)
      }
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [symbol, range])

  return { history, loading, error }
}
