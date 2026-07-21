import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { getItems, addItem, updateItem, deleteItem } from '../services/storageService'
import type { Item, NewItem } from '../types'

export type SaveResult = { data?: Item; error?: { message: string } }

export function useItems(user: User) {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    const { data, error } = await getItems()
    if (error) setError(error.message)
    else setItems(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const saveItem = useCallback(
    async (item: NewItem): Promise<SaveResult> => {
      const { data, error } = await addItem({ ...item, user_id: user.id })
      if (error || !data) return { error: error ?? { message: 'Save failed' } }
      setItems((prev) => [data, ...prev])
      return { data }
    },
    [user],
  )

  const editItem = useCallback(
    async (id: string, changes: Partial<NewItem>): Promise<SaveResult> => {
      const { data, error } = await updateItem(id, changes)
      if (error || !data) return { error: error ?? { message: 'Update failed' } }
      setItems((prev) => prev.map((i) => (i.id === id ? data : i)))
      return { data }
    },
    [],
  )

  const removeItem = useCallback(async (id: string) => {
    const { error } = await deleteItem(id)
    if (error) return { error }
    setItems((prev) => prev.filter((i) => i.id !== id))
    return {}
  }, [])

  return { items, loading, error, saveItem, editItem, removeItem, refresh }
}
