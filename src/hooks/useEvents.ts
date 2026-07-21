import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { getEvents, insertEvent, deleteEvent } from '../services/storageService'
import type { CalendarEvent } from '../types'

function byStartsAt(a: CalendarEvent, b: CalendarEvent): number {
  return a.starts_at.localeCompare(b.starts_at)
}

// Events sorted by start time. Mutations return true on success.
export function useEvents(user: User) {
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getEvents().then(({ data, error }) => {
      if (cancelled) return
      if (error) setError(error.message)
      setEvents(data ?? [])
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [user])

  const addEvent = useCallback(
    async (title: string, startsAt: string, endsAt: string) => {
      const { data, error } = await insertEvent({
        title,
        starts_at: startsAt,
        ends_at: endsAt,
        user_id: user.id,
      })
      if (error || !data) {
        setError(error?.message ?? 'Could not add event')
        return false
      }
      setEvents((prev) => [...prev, data].sort(byStartsAt))
      return true
    },
    [user],
  )

  const removeEvent = useCallback(async (id: string) => {
    const { error } = await deleteEvent(id)
    if (error) {
      setError(error.message)
      return false
    }
    setEvents((prev) => prev.filter((e) => e.id !== id))
    return true
  }, [])

  return { events, loading, error, addEvent, removeEvent }
}
