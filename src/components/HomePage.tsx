import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  AlarmClock,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  LineChart,
  Link2,
  ListTodo,
  Newspaper,
} from 'lucide-react'
import type { Page } from '../hooks/usePage'
import { useItems } from '../hooks/useItems'
import { useTodos } from '../hooks/useTodos'
import { useReminders } from '../hooks/useReminders'
import { useEvents } from '../hooks/useEvents'
import { useQuotes } from '../hooks/useQuotes'
import { useNews } from '../hooks/useNews'
import IndicesStrip, { INDEX_SYMBOLS } from './finance/IndicesStrip'
import { relativeTime } from './NewsPage'
import Highlight from './Highlight'
import { getFaviconUrl, getYouTubeThumbnail } from '../utils/links'
import { matchesWords } from '../utils/search'
import type { Profile } from '../types'

interface HomePageProps {
  user: User
  searchWords: string[]
  onNavigate: (page: Page) => void
  profile: Profile | null
}

const LATEST_LINKS_COUNT = 5
const OPEN_TODOS_COUNT = 6
const HEADLINES_COUNT = 5

function greeting(now: Date): string {
  const h = now.getHours()
  if (h < 5) return 'Good night'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function formatDue(iso: string): string {
  return new Date(iso).toLocaleString('nb-NO', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

// The daily digest: the important slice of every tab in one glance.
export default function HomePage({ user, searchWords, onNavigate, profile }: HomePageProps) {
  const { items } = useItems(user)
  const { lists, todos, toggleTodo } = useTodos(user)
  const { reminders, toggleReminder } = useReminders(user)
  const { events } = useEvents(user)
  const { quotes } = useQuotes(INDEX_SYMBOLS)
  const { articles } = useNews('top')
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  // Reminders: everything overdue, topped up with the next few upcoming.
  const openReminders = reminders.filter(
    (r) => !r.done && matchesWords(searchWords, r.text),
  )
  const overdue = openReminders.filter((r) => new Date(r.due_at) <= now)
  const upcomingReminders = openReminders
    .filter((r) => new Date(r.due_at) > now)
    .slice(0, Math.max(1, 4 - overdue.length))

  // Events: what's left of today; otherwise the next few coming up.
  const liveEvents = events.filter(
    (e) => new Date(e.ends_at) >= now && matchesWords(searchWords, e.title),
  )
  const todayEvents = liveEvents.filter((e) => isSameDay(new Date(e.starts_at), now))
  const nextEvents = todayEvents.length > 0 ? [] : liveEvents.slice(0, 3)

  // To-dos: open items across every list, oldest first (they've waited longest).
  const listNameById = new Map(lists.map((l) => [l.id, l.name]))
  const openTodos = todos
    .filter(
      (t) => !t.done && matchesWords(searchWords, t.text, listNameById.get(t.list_id) ?? null),
    )
    .slice(0, OPEN_TODOS_COUNT)
  const openTodoTotal = todos.filter((t) => !t.done).length

  // News: top headlines.
  const headlines = articles
    .filter((a) => matchesWords(searchWords, a.title, a.source))
    .slice(0, HEADLINES_COUNT)

  // Links: latest saves.
  const latestLinks = items
    .filter((i) =>
      matchesWords(searchWords, i.title, i.description, i.domain, ...i.tags),
    )
    .slice(0, LATEST_LINKS_COUNT)

  // Greet by first name where we have one, then username, then the email
  // local-part for accounts that predate profiles.
  const name =
    profile?.name?.trim().split(/\s+/)[0] ??
    profile?.username ??
    user.email?.split('@')[0] ??
    'there'

  return (
    <main className="max-w-6xl mx-auto px-4 py-10 space-y-10">
      <div>
        <h1 className="font-display text-display font-normal tracking-tight">
          {greeting(now)}, {name}
        </h1>
        <p className="text-sm text-muted">
          {now.toLocaleDateString('nb-NO', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
          {overdue.length > 0 && (
            <span className="text-neg font-medium">
              {' '}
              · {overdue.length} overdue reminder{overdue.length > 1 ? 's' : ''}
            </span>
          )}
        </p>
      </div>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-xl font-medium tracking-tight">
            <LineChart className="w-4 h-4 text-accent" /> Markets
          </h2>
          <OpenButton page="finance" onNavigate={onNavigate} />
        </div>
        <IndicesStrip quotes={quotes} />
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <DigestCard icon={AlarmClock} title="Reminders" page="planner" onNavigate={onNavigate}>
          {overdue.length === 0 && upcomingReminders.length === 0 ? (
            <EmptyNote text="Nothing due — all clear." />
          ) : (
            <ul className="space-y-1.5">
              {[...overdue, ...upcomingReminders].map((reminder) => {
                const isOverdue = new Date(reminder.due_at) <= now
                return (
                  <li key={reminder.id} className="flex items-start gap-2">
                    <button
                      onClick={() => toggleReminder(reminder.id, true)}
                      title="Mark as done"
                      className="mt-0.5 shrink-0 text-faint hover:text-accent"
                    >
                      <Circle className="w-4 h-4" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm leading-snug text-ink-soft break-words">
                        <Highlight text={reminder.text} words={searchWords} />
                      </p>
                      <p className={`text-xs ${isOverdue ? 'text-neg' : 'text-subtle'}`}>
                        {isOverdue && 'Overdue · '}
                        {formatDue(reminder.due_at)}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </DigestCard>

        <DigestCard
          icon={CalendarDays}
          title={todayEvents.length > 0 ? 'Today' : 'Coming up'}
          page="planner"
          onNavigate={onNavigate}
        >
          {todayEvents.length === 0 && nextEvents.length === 0 ? (
            <EmptyNote text="No events on the horizon." />
          ) : (
            <ul className="space-y-1.5">
              {(todayEvents.length > 0 ? todayEvents : nextEvents).map((event) => {
                const ongoing =
                  new Date(event.starts_at) <= now && new Date(event.ends_at) >= now
                return (
                  <li key={event.id}>
                    <p className="text-sm leading-snug text-ink-soft break-words">
                      <Highlight text={event.title} words={searchWords} />
                      {ongoing && (
                        <span className="ml-1.5 text-xs font-medium bg-pos-soft text-pos rounded-full px-1.5 py-0.5">
                          now
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-subtle">
                      {!isSameDay(new Date(event.starts_at), now) &&
                        `${new Date(event.starts_at).toLocaleDateString('nb-NO', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })} · `}
                      {formatTime(event.starts_at)}–{formatTime(event.ends_at)}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </DigestCard>

        <DigestCard
          icon={ListTodo}
          title={`To-dos${openTodoTotal > 0 ? ` (${openTodoTotal} open)` : ''}`}
          page="planner"
          onNavigate={onNavigate}
        >
          {openTodos.length === 0 ? (
            <EmptyNote text="No open to-dos. Enjoy it." />
          ) : (
            <ul className="space-y-1.5">
              {openTodos.map((todo) => (
                <li key={todo.id} className="flex items-start gap-2">
                  <button
                    onClick={() => toggleTodo(todo.id, true)}
                    title="Mark as done"
                    className="mt-0.5 shrink-0 text-faint hover:text-accent"
                  >
                    <Circle className="w-4 h-4" />
                  </button>
                  <p className="flex-1 min-w-0 text-sm leading-snug text-ink-soft break-words">
                    <Highlight text={todo.text} words={searchWords} />
                    <span className="ml-1.5 text-xs text-subtle">
                      {listNameById.get(todo.list_id)}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </DigestCard>

        <DigestCard icon={Link2} title="Latest saves" page="links" onNavigate={onNavigate}>
          {latestLinks.length === 0 ? (
            <EmptyNote text="Nothing saved yet — paste your first link in the Links tab." />
          ) : (
            <ul className="space-y-1.5">
              {latestLinks.map((item) => {
                const icon =
                  item.kind === 'youtube'
                    ? getYouTubeThumbnail(item.url)
                    : getFaviconUrl(item.url)
                return (
                  <li key={item.id}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 group"
                    >
                      {icon && (
                        <img src={icon} alt="" className="w-4 h-4 rounded-control object-cover shrink-0" />
                      )}
                      <span className="flex-1 min-w-0 truncate text-sm text-ink-soft group-hover:text-accent">
                        <Highlight
                          text={item.title || item.domain || item.url}
                          words={searchWords}
                        />
                      </span>
                      <span className="text-xs text-subtle shrink-0">{item.domain}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
        </DigestCard>

        <DigestCard icon={Newspaper} title="Headlines" page="news" onNavigate={onNavigate}>
          {headlines.length === 0 ? (
            <EmptyNote text="No headlines right now." />
          ) : (
            <ul className="space-y-1.5">
              {headlines.map((article) => (
                <li key={article.link}>
                  <a
                    href={article.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group"
                  >
                    <p className="text-sm leading-snug text-ink-soft group-hover:text-accent break-words">
                      <Highlight text={article.title} words={searchWords} />
                    </p>
                    <p className="text-xs text-subtle">
                      {article.source}
                      {article.publishedAt && ` · ${relativeTime(article.publishedAt, now)}`}
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </DigestCard>
      </div>
    </main>
  )
}

function DigestCard({
  icon: Icon,
  title,
  page,
  onNavigate,
  children,
}: {
  icon: typeof Link2
  title: string
  page: Page
  onNavigate: (page: Page) => void
  children: React.ReactNode
}) {
  return (
    <section className="bg-surface rounded-card shadow-card p-6 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-xl font-medium tracking-tight">
          <Icon className="w-4 h-4 text-accent" /> {title}
        </h2>
        <OpenButton page={page} onNavigate={onNavigate} />
      </div>
      {children}
    </section>
  )
}

function OpenButton({ page, onNavigate }: { page: Page; onNavigate: (page: Page) => void }) {
  return (
    <button
      onClick={() => onNavigate(page)}
      className="flex items-center gap-1 text-sm text-accent hover:underline font-medium"
    >
      Open <ArrowRight className="w-3.5 h-3.5" />
    </button>
  )
}

function EmptyNote({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-subtle">
      <CheckCircle2 className="w-4 h-4 text-pos" /> {text}
    </p>
  )
}
