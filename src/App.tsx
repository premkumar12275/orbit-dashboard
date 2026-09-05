import { useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Loader2 } from 'lucide-react'
import { useAuth } from './hooks/useAuth'
import { usePage } from './hooks/usePage'
import { useTheme } from './hooks/useTheme'
import { useProfile } from './hooks/useProfile'
import { isSupabaseConfigured } from './services/supabaseClient'
import AuthPage from './components/auth/AuthPage'
import Header from './components/Header'
import HomePage from './components/HomePage'
import LinksPage from './components/LinksPage'
import PlannerPage from './components/PlannerPage'
import FinancePage from './components/finance/FinancePage'
import NewsPage from './components/NewsPage'
import ProfilePage from './components/ProfilePage'

// The logged-in shell: header (nav + global search) and the active page.
function Dashboard({ user }: { user: User }) {
  const [page, navigate] = usePage()
  const [theme, toggleTheme] = useTheme()
  // Owned here so the header identity button and the profile page never
  // disagree after a rename.
  const { profile, loading: profileLoading, error: profileError, save: saveProfile } =
    useProfile(user)
  const [search, setSearch] = useState('')

  const searchWords = useMemo(
    () => search.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [search],
  )

  return (
    <div className="min-h-screen">
      <Header
        user={user}
        search={search}
        onSearchChange={setSearch}
        page={page}
        onNavigate={navigate}
        theme={theme}
        onToggleTheme={toggleTheme}
        profile={profile}
      />
      {page === 'home' && (
        <HomePage
          user={user}
          searchWords={searchWords}
          onNavigate={navigate}
          profile={profile}
        />
      )}
      {page === 'planner' && <PlannerPage user={user} searchWords={searchWords} />}
      {page === 'finance' && <FinancePage user={user} searchWords={searchWords} />}
      {page === 'links' && <LinksPage user={user} searchWords={searchWords} />}
      {page === 'news' && <NewsPage searchWords={searchWords} />}
      {page === 'profile' && (
        <ProfilePage
          user={user}
          profile={profile}
          loading={profileLoading}
          error={profileError}
          save={saveProfile}
        />
      )}
    </div>
  )
}

export default function App() {
  const { user, loading } = useAuth()

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md bg-surface rounded-card shadow-card p-6 text-sm leading-relaxed">
          <h1 className="font-display text-2xl font-normal mb-2">Supabase not configured</h1>
          <p>
            Copy <code className="bg-canvas px-1 rounded-control">.env.example</code> to{' '}
            <code className="bg-canvas px-1 rounded-control">.env</code> and fill in{' '}
            <code className="bg-canvas px-1 rounded-control">VITE_SUPABASE_URL</code> and{' '}
            <code className="bg-canvas px-1 rounded-control">VITE_SUPABASE_PUBLISHABLE_KEY</code> from
            your Supabase project settings, then restart the dev server.
          </p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-subtle" />
      </div>
    )
  }

  return user ? <Dashboard user={user} /> : <AuthPage />
}
