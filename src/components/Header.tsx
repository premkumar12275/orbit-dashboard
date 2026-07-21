import type { User } from '@supabase/supabase-js'
import {
  BrainCircuit,
  CalendarCheck,
  Home,
  LineChart,
  Link2,
  LogOut,
  Newspaper,
  Search,
} from 'lucide-react'
import { signOut } from '../services/storageService'
import type { Page } from '../hooks/usePage'

interface HeaderProps {
  user: User
  search: string
  onSearchChange: (value: string) => void
  page: Page
  onNavigate: (page: Page) => void
}

const NAV: { page: Page; label: string; icon: typeof Home }[] = [
  { page: 'home', label: 'Home', icon: Home },
  { page: 'planner', label: 'Planner', icon: CalendarCheck },
  { page: 'finance', label: 'Finance', icon: LineChart },
  { page: 'links', label: 'Links', icon: Link2 },
  { page: 'news', label: 'News', icon: Newspaper },
]

export default function Header({ user, search, onSearchChange, page, onNavigate }: HeaderProps) {
  return (
    <header className="sticky top-0 z-10 bg-stone-100/90 backdrop-blur border-b border-stone-200">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <BrainCircuit className="w-6 h-6 text-indigo-600" />
          <span className="font-bold tracking-tight hidden xl:inline">Orbit</span>
        </div>

        <nav className="flex items-center gap-1 shrink-0">
          {NAV.map(({ page: navPage, label, icon: Icon }) => {
            const active = page === navPage
            return (
              <button
                key={navPage}
                onClick={() => onNavigate(navPage)}
                title={label}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-stone-500 hover:text-stone-700 hover:bg-stone-200'
                }`}
              >
                {/* Inline style beats the global .lucide rule — active tabs
                    get a visibly bolder icon, iOS-tab-bar style. */}
                <Icon className="w-4 h-4" style={{ strokeWidth: active ? 2.5 : undefined }} />
                <span className="hidden md:inline">{label}</span>
              </button>
            )
          })}
        </nav>

        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search your mind…"
            className="w-full rounded-full bg-white border border-stone-200 pl-9 pr-4 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="ml-auto flex items-center gap-3 shrink-0">
          <span className="text-sm text-stone-500 hidden xl:inline">{user.email}</span>
          <button
            onClick={() => signOut()}
            title="Sign out"
            className="p-2 rounded-full hover:bg-stone-200 text-stone-500"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  )
}
