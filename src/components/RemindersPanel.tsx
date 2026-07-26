import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { AlarmClock, AlertTriangle, CheckCircle2, Circle, Plus, X } from 'lucide-react'
import { useReminders } from '../hooks/useReminders'
import { matchesWords } from '../utils/search'
import Highlight from './Highlight'
import type { Reminder } from '../types'

interface RemindersPanelProps {
  user: User
  searchWords: string[]
}

function formatDue(iso: string): string {
  return new Date(iso).toLocaleString('nb-NO', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function RemindersPanel({ user, searchWords }: RemindersPanelProps) {
  const { reminders, loading, error, addReminder, toggleReminder, removeReminder } =
    useReminders(user)
  const [text, setText] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [now, setNow] = useState(() => new Date())

  // Re-evaluate overdue/upcoming once a minute while the app is open.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  const visible = reminders.filter((r) => matchesWords(searchWords, r.text))
  const overdue = visible.filter((r) => !r.done && new Date(r.due_at) <= now)
  const upcoming = visible.filter((r) => !r.done && new Date(r.due_at) > now)
  const completed = visible.filter((r) => r.done)

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || !dueAt) return
    if (await addReminder(trimmed, new Date(dueAt).toISOString())) {
      setText('')
      setDueAt('')
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-4 space-y-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <AlarmClock className="w-4 h-4 text-indigo-600" /> Reminders
        {overdue.length > 0 && (
          <span className="text-xs font-medium bg-red-100 text-red-700 rounded-full px-2 py-0.5">
            {overdue.length} overdue
          </span>
        )}
      </h2>

      <form onSubmit={handleAdd} className="space-y-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Remind me to…"
          className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="flex gap-2">
          <input
            type="datetime-local"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="flex-1 min-w-0 rounded-lg border border-stone-200 px-3 py-1.5 text-sm text-stone-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={!text.trim() || !dueAt}
            title="Add reminder"
            className="rounded-lg bg-indigo-600 text-white px-3 hover:bg-indigo-700 disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-stone-400">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-stone-400">
          {searchWords.length > 0 ? 'No matching reminders.' : 'No reminders yet.'}
        </p>
      ) : (
        <div className="space-y-3">
          {overdue.length > 0 && (
            <ReminderGroup
              label="Overdue"
              labelClass="text-red-600"
              icon={<AlertTriangle className="w-3.5 h-3.5" />}
              reminders={overdue}
              overdue
              searchWords={searchWords}
              onToggle={toggleReminder}
              onRemove={removeReminder}
            />
          )}
          {upcoming.length > 0 && (
            <ReminderGroup
              label="Upcoming"
              labelClass="text-stone-500"
              reminders={upcoming}
              searchWords={searchWords}
              onToggle={toggleReminder}
              onRemove={removeReminder}
            />
          )}
          {completed.length > 0 && (
            <ReminderGroup
              label="Done"
              labelClass="text-stone-400"
              reminders={completed}
              searchWords={searchWords}
              onToggle={toggleReminder}
              onRemove={removeReminder}
            />
          )}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

interface ReminderGroupProps {
  label: string
  labelClass: string
  icon?: React.ReactNode
  reminders: Reminder[]
  overdue?: boolean
  searchWords: string[]
  onToggle: (id: string, done: boolean) => Promise<boolean>
  onRemove: (id: string) => Promise<boolean>
}

function ReminderGroup({
  label,
  labelClass,
  icon,
  reminders,
  overdue = false,
  searchWords,
  onToggle,
  onRemove,
}: ReminderGroupProps) {
  return (
    <div>
      <h3
        className={`flex items-center gap-1 text-xs font-semibold uppercase tracking-wide mb-1 ${labelClass}`}
      >
        {icon}
        {label}
      </h3>
      <ul className="space-y-1">
        {reminders.map((reminder) => (
          <li key={reminder.id} className="group/reminder flex items-start gap-2">
            <button
              onClick={() => onToggle(reminder.id, !reminder.done)}
              title={reminder.done ? 'Mark as not done' : 'Mark as done'}
              className="mt-0.5 shrink-0 text-stone-300 hover:text-indigo-600"
            >
              {reminder.done ? (
                <CheckCircle2 className="w-4 h-4 text-indigo-500" />
              ) : (
                <Circle className="w-4 h-4" />
              )}
            </button>
            <div className="flex-1 min-w-0">
              <p
                className={`text-sm leading-snug break-words ${
                  reminder.done ? 'line-through text-stone-400' : 'text-stone-700'
                }`}
              >
                <Highlight text={reminder.text} words={searchWords} />
              </p>
              <p className={`text-xs ${overdue ? 'text-red-500' : 'text-stone-400'}`}>
                {formatDue(reminder.due_at)}
              </p>
            </div>
            <button
              onClick={() => onRemove(reminder.id)}
              title="Delete reminder"
              className="opacity-0 group-hover/reminder:opacity-100 shrink-0 p-0.5 rounded text-stone-300 hover:text-red-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
