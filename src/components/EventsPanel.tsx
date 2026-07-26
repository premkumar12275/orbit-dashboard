import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { CalendarDays, Plus, X } from 'lucide-react'
import { useEvents } from '../hooks/useEvents'
import { matchesWords } from '../utils/search'
import Highlight from './Highlight'
import type { CalendarEvent } from '../types'

interface EventsPanelProps {
  user: User
  searchWords: string[]
}

// Date object → value for <input type="datetime-local"> (local time).
function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function dayLabel(d: Date, now: Date): string {
  if (isSameDay(d, now)) return 'Today'
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (isSameDay(d, tomorrow)) return 'Tomorrow'
  return d.toLocaleDateString('nb-NO', { weekday: 'short', day: 'numeric', month: 'short' })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })
}

function formatDuration(startsAt: string, endsAt: string): string {
  const minutes = Math.round(
    (new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60_000,
  )
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

interface DayGroup {
  key: string
  label: string
  events: CalendarEvent[]
}

export default function EventsPanel({ user, searchWords }: EventsPanelProps) {
  const { events, loading, error, addEvent, removeEvent } = useEvents(user)
  const [title, setTitle] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  // Picking a start auto-fills the end one hour later; adjusting either
  // afterwards sets the duration implicitly.
  function handleStartChange(value: string) {
    setStartsAt(value)
    if (value && (!endsAt || endsAt <= value)) {
      setEndsAt(toLocalInputValue(new Date(new Date(value).getTime() + 60 * 60_000)))
    }
  }

  const valid = title.trim() && startsAt && endsAt && endsAt > startsAt

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const ok = await addEvent(
      title.trim(),
      new Date(startsAt).toISOString(),
      new Date(endsAt).toISOString(),
    )
    if (ok) {
      setTitle('')
      setStartsAt('')
      setEndsAt('')
    }
  }

  const visible = events.filter((e) => matchesWords(searchWords, e.title))
  const upcoming = visible.filter((e) => new Date(e.ends_at) >= now)
  const past = visible.filter((e) => new Date(e.ends_at) < now).reverse()

  const dayGroups: DayGroup[] = []
  for (const event of upcoming) {
    const start = new Date(event.starts_at)
    const key = start.toDateString()
    const last = dayGroups[dayGroups.length - 1]
    if (last && last.key === key) last.events.push(event)
    else dayGroups.push({ key, label: dayLabel(start, now), events: [event] })
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-4 space-y-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <CalendarDays className="w-4 h-4 text-indigo-600" /> Events
      </h2>

      <form onSubmit={handleAdd} className="space-y-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What's happening?"
          className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="grid grid-cols-[1fr_auto] gap-2 items-center text-xs text-stone-500">
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => handleStartChange(e.target.value)}
            title="Start"
            className="min-w-0 rounded-lg border border-stone-200 px-3 py-1.5 text-sm text-stone-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <span>from</span>
          <input
            type="datetime-local"
            value={endsAt}
            min={startsAt || undefined}
            onChange={(e) => setEndsAt(e.target.value)}
            title="End"
            className="min-w-0 rounded-lg border border-stone-200 px-3 py-1.5 text-sm text-stone-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={!valid}
            title="Add event"
            className="rounded-lg bg-indigo-600 text-white px-3 py-1.5 hover:bg-indigo-700 disabled:opacity-40 justify-self-stretch"
          >
            <Plus className="w-4 h-4 mx-auto" />
          </button>
        </div>
        {startsAt && endsAt && endsAt > startsAt && (
          <p className="text-xs text-stone-400">
            Duration: {formatDuration(startsAt, endsAt)}
          </p>
        )}
      </form>

      {loading ? (
        <p className="text-sm text-stone-400">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-stone-400">
          {searchWords.length > 0 ? 'No matching events.' : 'No events yet.'}
        </p>
      ) : (
        <div className="space-y-3">
          {dayGroups.map((group) => (
            <div key={group.key}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">
                {group.label}
              </h3>
              <ul className="space-y-1.5">
                {group.events.map((event) => (
                  <EventRow
                    key={event.id}
                    event={event}
                    now={now}
                    searchWords={searchWords}
                    onRemove={removeEvent}
                  />
                ))}
              </ul>
            </div>
          ))}
          {past.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-400 mb-1">
                Past
              </h3>
              <ul className="space-y-1.5 opacity-60">
                {past.map((event) => (
                  <EventRow
                    key={event.id}
                    event={event}
                    now={now}
                    searchWords={searchWords}
                    onRemove={removeEvent}
                    showDate
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

interface EventRowProps {
  event: CalendarEvent
  now: Date
  searchWords: string[]
  onRemove: (id: string) => Promise<boolean>
  showDate?: boolean
}

function EventRow({ event, now, searchWords, onRemove, showDate = false }: EventRowProps) {
  const ongoing = new Date(event.starts_at) <= now && new Date(event.ends_at) >= now
  return (
    <li className="group/event flex items-start gap-2">
      <div className="flex-1 min-w-0">
        <p className="text-sm leading-snug text-stone-700 break-words">
          <Highlight text={event.title} words={searchWords} />
          {ongoing && (
            <span className="ml-1.5 text-xs font-medium bg-emerald-100 text-emerald-700 rounded-full px-1.5 py-0.5">
              now
            </span>
          )}
        </p>
        <p className="text-xs text-stone-400">
          {showDate &&
            `${new Date(event.starts_at).toLocaleDateString('nb-NO', {
              day: 'numeric',
              month: 'short',
            })} · `}
          {formatTime(event.starts_at)}–{formatTime(event.ends_at)} ·{' '}
          {formatDuration(event.starts_at, event.ends_at)}
        </p>
      </div>
      <button
        onClick={() => onRemove(event.id)}
        title="Delete event"
        className="opacity-0 group-hover/event:opacity-100 shrink-0 p-0.5 rounded text-stone-300 hover:text-red-600"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </li>
  )
}
