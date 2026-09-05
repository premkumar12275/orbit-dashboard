import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { fetchProfile, updateProfile } from '../services/storageService'
import type { Profile } from '../types'

interface ProfileChanges {
  name?: string | null
  username?: string
}

/**
 * The signed-in user's profile row.
 *
 * `profile` can legitimately be null: rows are created by a database trigger,
 * so an account made before migration 005 ran — or one whose trigger failed —
 * has none. Callers fall back to the email local-part rather than breaking.
 */
export function useProfile(user: User) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error: loadError } = await fetchProfile(user.id)
    if (loadError) {
      setError('Could not load your profile.')
    } else {
      setProfile(data)
      setError(null)
    }
    setLoading(false)
  }, [user.id])

  useEffect(() => {
    load()
  }, [load])

  /** Returns null on success, or a message to show the user. */
  const save = useCallback(
    async (changes: ProfileChanges): Promise<string | null> => {
      const { data, error: saveError } = await updateProfile(user.id, changes)
      if (saveError) {
        // Postgres surfaces both of these as plain constraint failures; the
        // raw text ("duplicate key value violates…") is not user-facing.
        if (saveError.code === '23505') return 'That username is already taken.'
        if (saveError.code === '23514') {
          return 'Usernames are 3–30 characters: letters, numbers and underscores, starting with a letter.'
        }
        return saveError.message
      }
      setProfile(data)
      return null
    },
    [user.id],
  )

  return { profile, loading, error, save }
}

/** Best available display name, in descending order of specificity. */
export function displayName(profile: Profile | null, user: User): string {
  return profile?.username ?? user.email?.split('@')[0] ?? 'you'
}
