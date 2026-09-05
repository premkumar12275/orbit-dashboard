import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { AtSign, Calendar, Loader2, LogOut, Mail, UserRound } from 'lucide-react'
import { signOut } from '../services/storageService'
import type { Profile } from '../types'

// The profile state is owned by the Dashboard and shared with the header, so
// a rename here updates the identity button immediately instead of waiting
// for a reload.
interface ProfilePageProps {
  user: User
  profile: Profile | null
  loading: boolean
  error: string | null
  save: (changes: { name?: string | null; username?: string }) => Promise<string | null>
}

function formatJoined(iso: string): string {
  return new Date(iso).toLocaleDateString('nb-NO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export default function ProfilePage({
  user,
  profile,
  loading,
  error,
  save,
}: ProfilePageProps) {
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Seed the form once the profile arrives, and re-seed if it is reloaded.
  useEffect(() => {
    setName(profile?.name ?? '')
    setUsername(profile?.username ?? '')
  }, [profile])

  const dirty =
    profile !== null &&
    (name.trim() !== (profile.name ?? '') || username !== profile.username)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!dirty) return
    setSaving(true)
    setSaved(false)
    setSaveError(null)
    const problem = await save({
      name: name.trim() === '' ? null : name.trim(),
      username,
    })
    if (problem) setSaveError(problem)
    else setSaved(true)
    setSaving(false)
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-10 space-y-10">
      <div>
        <h1 className="font-display text-display font-normal tracking-tight">
          {profile?.name || profile?.username || 'Your profile'}
        </h1>
        {profile && (
          <p className="text-sm text-muted">
            @{profile.username} · joined {formatJoined(profile.created_at)}
          </p>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-subtle" />
        </div>
      ) : error ? (
        <p className="text-sm text-neg">{error}</p>
      ) : (
        <>
          <section className="bg-surface rounded-card shadow-card p-6 space-y-5">
            <h2 className="font-display text-xl font-medium tracking-tight">Details</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail icon={UserRound} label="Name" value={profile?.name ?? 'Not set'} />
              <Detail
                icon={AtSign}
                label="Username"
                value={profile ? `@${profile.username}` : '—'}
              />
              <Detail icon={Mail} label="Email" value={user.email ?? '—'} />
              <Detail
                icon={Calendar}
                label="Member since"
                value={profile ? formatJoined(profile.created_at) : '—'}
              />
            </dl>
          </section>

          {profile ? (
            <form
              onSubmit={handleSubmit}
              className="bg-surface rounded-card shadow-card p-6 space-y-4"
            >
              <h2 className="font-display text-xl font-medium tracking-tight">
                Edit profile
              </h2>

              <label className="block space-y-1">
                <span className="text-xs text-subtle">Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-control border border-line-strong px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-subtle">Username</span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.trim().toLowerCase())}
                  placeholder="username"
                  className="w-full rounded-control border border-line-strong px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </label>

              {saveError && <p className="text-sm text-neg">{saveError}</p>}
              {saved && !dirty && <p className="text-sm text-pos">Profile updated.</p>}

              <button
                type="submit"
                disabled={!dirty || saving}
                className="flex items-center gap-2 rounded-control bg-accent text-on-accent px-4 py-2 text-sm font-medium hover:bg-accent-strong disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save changes
              </button>
            </form>
          ) : (
            // Only reachable if the trigger never ran for this account.
            <p className="text-sm text-subtle">
              No profile record found for this account. Run migration 005 in the
              Supabase SQL editor, then reload.
            </p>
          )}

          <section className="bg-surface rounded-card shadow-card p-6 space-y-3">
            <h2 className="font-display text-xl font-medium tracking-tight">Account</h2>
            <button
              onClick={() => signOut()}
              className="flex items-center gap-2 rounded-control border border-line-strong px-4 py-2 text-sm font-medium text-muted hover:border-neg hover:text-neg"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </section>
        </>
      )}
    </main>
  )
}

function Detail({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof UserRound
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3 min-w-0">
      <Icon className="w-4 h-4 mt-0.5 shrink-0 text-accent" />
      <div className="min-w-0">
        <dt className="text-xs text-subtle">{label}</dt>
        <dd className="text-sm font-medium break-words">{value}</dd>
      </div>
    </div>
  )
}
