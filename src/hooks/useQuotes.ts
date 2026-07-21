import { useCallback, useEffect, useState } from 'react'
import { fetchStockQuotes } from '../services/storageService'
import type { StockQuote } from '../types'

const REFRESH_INTERVAL_MS = 60_000

// Live quotes for a set of symbols, refreshed every minute while mounted.
export function useQuotes(symbols: string[]) {
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({})
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Stable dependency: refetch when the set of symbols changes, not when the
  // array identity does.
  const symbolsKey = [...symbols].sort().join(',')

  const refresh = useCallback(async () => {
    const list = symbolsKey ? symbolsKey.split(',') : []
    if (list.length === 0) {
      setQuotes({})
      return
    }
    setLoading(true)
    const { data, error } = await fetchStockQuotes(list)
    if (error || !data) {
      setError('Could not fetch prices — is the fetch-quotes function deployed?')
    } else {
      setError(null)
      setQuotes(Object.fromEntries(data.quotes.map((q) => [q.symbol, q])))
      setUpdatedAt(new Date())
    }
    setLoading(false)
  }, [symbolsKey])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, REFRESH_INTERVAL_MS)
    return () => clearInterval(id)
  }, [refresh])

  return { quotes, updatedAt, loading, error, refresh }
}
