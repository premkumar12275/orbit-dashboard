import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  getWatchlist,
  insertWatchlistStock,
  deleteWatchlistStock,
} from '../services/storageService'
import type { WatchlistStock } from '../types'

export function useWatchlist(user: User) {
  const [stocks, setStocks] = useState<WatchlistStock[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getWatchlist().then(({ data, error }) => {
      if (cancelled) return
      if (error) setError(error.message)
      setStocks(data ?? [])
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [user])

  const addStock = useCallback(
    async (symbol: string, name: string | null) => {
      const { data, error } = await insertWatchlistStock({ symbol, name, user_id: user.id })
      if (error || !data) {
        // Unique constraint: adding a symbol twice is a no-op, not an error.
        if (error?.code === '23505') return true
        setError(error?.message ?? 'Could not add stock')
        return false
      }
      setStocks((prev) => [...prev, data])
      return true
    },
    [user],
  )

  const removeStock = useCallback(async (id: string) => {
    const { error } = await deleteWatchlistStock(id)
    if (error) {
      setError(error.message)
      return false
    }
    setStocks((prev) => prev.filter((s) => s.id !== id))
    return true
  }, [])

  return { stocks, loading, error, addStock, removeStock }
}
