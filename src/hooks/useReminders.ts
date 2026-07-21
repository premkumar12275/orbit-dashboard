import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  getReminders,
  insertReminder,
  updateReminder,
  deleteReminder,
} from '../services/storageService'
import type { Reminder } from '../types'

function byDueAt(a: Reminder, b: Reminder): number {
  return a.due_at.localeCompare(b.due_at)
}

// Reminders sorted soonest-first. Mutations return true on success.
export function useReminders(user: User) {
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getReminders().then(({ data, error }) => {
      if (cancelled) return
      if (error) setError(error.message)
      setReminders(data ?? [])
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [user])

  const addReminder = useCallback(
    async (text: string, dueAt: string) => {
      const { data, error } = await insertReminder({ text, due_at: dueAt, user_id: user.id })
      if (error || !data) {
        setError(error?.message ?? 'Could not add reminder')
        return false
      }
      setReminders((prev) => [...prev, data].sort(byDueAt))
      return true
    },
    [user],
  )

  const toggleReminder = useCallback(async (id: string, done: boolean) => {
    const { data, error } = await updateReminder(id, { done })
    if (error || !data) {
      setError(error?.message ?? 'Could not update reminder')
      return false
    }
    setReminders((prev) => prev.map((r) => (r.id === id ? data : r)))
    return true
  }, [])

  const removeReminder = useCallback(async (id: string) => {
    const { error } = await deleteReminder(id)
    if (error) {
      setError(error.message)
      return false
    }
    setReminders((prev) => prev.filter((r) => r.id !== id))
    return true
  }, [])

  return { reminders, loading, error, addReminder, toggleReminder, removeReminder }
}
