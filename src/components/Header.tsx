import type { User } from '@supabase/supabase-js'
import {
  BrainCircuit,
  CalendarCheck,
  Home,
  LineChart,
  Link2,
  LogOut,
  Moon,
  Newspaper,
  Search,
  Sun,
  UserRound,
} from 'lucide-react'
import { signOut } from '../services/storageService'
import type { Page } from '../hooks/usePage'
import type { Theme } from '../hooks/useTheme'
import { displayName } from '../hooks/useProfile'
import type { Profile } from '../types'

interface HeaderProps {
  user: User
  search: string
  onSearchChange: (value: string) => void
  page: Page
  onNavigate: (page: Page) => void
  theme: Theme
  onToggleTheme: () => void
  profile: Profile | null
}

const NAV: { page: Page; label: string; icon: typeof Home }[] = [
  { page: 'home', label: 'Home', icon: Home },
  { page: 'planner', label: 'Planner', icon: CalendarCheck },
  { page: 'finance', label: 'Finance', icon: LineChart },
  { page: 'links', label: 'Links', icon: Link2 },
  { page: 'news', label: 'News', icon: Newspaper },
]

// Nav renders twice: inline (md+, horizontal pills) and as a full-width
// row below the search on mobile (icon over label, evenly spread). One
// source of truth for the buttons keeps them in sync.
function NavButtons({
  page,
  onNavigate,
  variant,
}: {
  page: Page
  onNavigate: (page: Page) => void
  variant: 'inline' | 'stacked'
}) {
  return (
    <>
      {NAV.map(({ page: navPage, label, icon: Icon }) => {
        const active = page === navPage
        const base =
          variant === 'inline'
            ? 'flex items-center gap-1.5 rounded-full px-3 py-1 text-sm'
            : 'flex flex-1 flex-col items-center gap-0.5 rounded-control py-1.5 text-[11px]'
        return (
          <button
            key={navPage}
            onClick={() => onNavigate(navPage)}
            title={label}
            className={`${base} font-medium transition-colors ${
              active
                ? variant === 'inline'
                  ? 'bg-accent text-on-accent'
                  : 'text-accent'
                : 'text-muted hover:text-ink-soft hover:bg-raised'
            }`}
          >
            {/* Inline style beats the global .lucide rule — active tabs get a
                visibly bolder icon, iOS-tab-bar style. */}
            <Icon className="w-4 h-4" style={{ strokeWidth: active ? 2.5 : undefined }} />
            <span className={variant === 'inline' ? 'hidden lg:inline' : ''}>{label}</span>
          </button>
        )
      })}
    </>
  )
}

export default function Header({
  user,
  search,
  onSearchChange,
  page,
  onNavigate,
  theme,
  onToggleTheme,
  profile,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-10 bg-canvas/90 backdrop-blur border-b border-line">
      <div className="max-w-6xl mx-auto px-4 py-2.5 space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <BrainCircuit className="w-6 h-6 text-accent" />
            <span className="font-display text-lg font-medium tracking-tight hidden sm:inline">Orbit</span>
          </div>

          {/* Inline nav on tablet/desktop only. */}
          <nav className="hidden md:flex items-center gap-1 shrink-0">
            <NavButtons page={page} onNavigate={onNavigate} variant="inline" />
          </nav>

          <div className="relative min-w-0 flex-1 md:max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search your mind…"
              className="w-full rounded-full bg-surface border border-line pl-9 pr-4 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="ml-auto flex items-center gap-1 shrink-0">
            <button
              onClick={() => onNavigate('profile')}
              title="Your profile"
              aria-current={page === 'profile' ? 'page' : undefined}
              className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium max-w-36 transition-colors ${
                page === 'profile'
                  ? 'text-accent'
                  : 'text-muted hover:bg-raised hover:text-ink-soft'
              }`}
            >
              <UserRound className="w-4 h-4 shrink-0" />
              <span className="truncate hidden sm:inline">{displayName(profile, user)}</span>
            </button>
            <button
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-full hover:bg-raised text-muted"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => signOut()}
              title="Sign out"
              className="p-2 rounded-full hover:bg-raised text-muted"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Full-width nav row on mobile only. */}
        <nav className="flex md:hidden items-stretch gap-1">
          <NavButtons page={page} onNavigate={onNavigate} variant="stacked" />
        </nav>
      </div>
    </header>
  )
}
