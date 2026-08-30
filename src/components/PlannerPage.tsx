import type { User } from '@supabase/supabase-js'
import RemindersPanel from './RemindersPanel'
import EventsPanel from './EventsPanel'
import TodoPanel from './TodoPanel'

interface PlannerPageProps {
  user: User
  searchWords: string[]
}

export default function PlannerPage({ user, searchWords }: PlannerPageProps) {
  return (
    <main className="max-w-6xl mx-auto px-4 py-10">
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3 items-start">
        <RemindersPanel user={user} searchWords={searchWords} />
        <EventsPanel user={user} searchWords={searchWords} />
        <TodoPanel user={user} searchWords={searchWords} />
      </div>
    </main>
  )
}
