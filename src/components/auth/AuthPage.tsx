import { useEffect, useState, type FormEvent } from 'react'
import { BrainCircuit, Check, Loader2, X } from 'lucide-react'
import { isUsernameAvailable, signIn, signUp } from '../../services/storageService'

type Mode = 'signin' | 'signup'
type Message = { kind: 'error' | 'info'; text: string }

// Mirrors the check constraint on profiles.username, so the form rejects
// anything the database would reject anyway.
const USERNAME_RE = /^[a-z][a-z0-9_]{2,29}$/
const USERNAME_RULE =
  '3–30 characters: lowercase letters, numbers and underscores, starting with a letter.'

type UsernameState =
  | { status: 'idle' | 'checking' | 'free' }
  | { status: 'invalid' | 'taken'; reason: string }

const FIELD =
  'w-full rounded-control border border-line-strong px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent'

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState<Message | null>(null)
  const [busy, setBusy] = useState(false)
  const [usernameState, setUsernameState] = useState<UsernameState>({ status: 'idle' })

  const signingUp = mode === 'signup'

  // Debounced availability check. Only meaningful while signing up, and only
  // once the value could legally exist.
  useEffect(() => {
    if (!signingUp || username === '') {
      setUsernameState({ status: 'idle' })
      return
    }
    if (!USERNAME_RE.test(username)) {
      setUsernameState({ status: 'invalid', reason: USERNAME_RULE })
      return
    }
    setUsernameState({ status: 'checking' })
    const timer = window.setTimeout(async () => {
      const { data, error } = await isUsernameAvailable(username)
      if (error) {
        // A failed check must not block signup — the database has the final
        // say, and the trigger will pick a free variant if it comes to it.
        setUsernameState({ status: 'idle' })
      } else {
        setUsernameState(
          data ? { status: 'free' } : { status: 'taken', reason: 'That username is taken.' },
        )
      }
    }, 400)
    return () => window.clearTimeout(timer)
  }, [username, signingUp])

  function switchMode() {
    setMode(signingUp ? 'signin' : 'signup')
    setMessage(null)
    setUsernameState({ status: 'idle' })
    setPassword('')
    setConfirm('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()

    if (signingUp) {
      if (!USERNAME_RE.test(username)) {
        setMessage({ kind: 'error', text: `Choose a valid username — ${USERNAME_RULE}` })
        return
      }
      if (password !== confirm) {
        setMessage({ kind: 'error', text: 'The two passwords do not match.' })
        return
      }
      if (usernameState.status === 'taken') {
        setMessage({ kind: 'error', text: 'That username is taken — pick another.' })
        return
      }
    }

    setBusy(true)
    setMessage(null)
    const { data, error } = signingUp
      ? await signUp(email, password, name, username)
      : await signIn(email, password)

    if (error) {
      setMessage({ kind: 'error', text: error.message })
    } else if (signingUp && !data.session) {
      setMessage({
        kind: 'info',
        text: 'Account created. Check your email for a confirmation link, then sign in.',
      })
      setMode('signin')
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 mb-8">
          <BrainCircuit className="w-8 h-8 text-accent" />
          <h1 className="font-display text-display font-normal tracking-tight">Orbit</h1>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-surface rounded-card shadow-card p-6 space-y-4"
        >
          <h2 className="font-display text-2xl font-normal tracking-tight">
            {signingUp ? 'Create your account' : 'Sign in'}
          </h2>

          {signingUp && (
            <>
              <input
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className={FIELD}
              />

              <div className="space-y-1">
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    // Usernames are stored lower-case; normalising as the user
                    // types keeps what they see identical to what is saved.
                    onChange={(e) => setUsername(e.target.value.trim().toLowerCase())}
                    placeholder="Username"
                    aria-describedby="username-hint"
                    className={`${FIELD} pr-9`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    {usernameState.status === 'checking' && (
                      <Loader2 className="w-4 h-4 animate-spin text-subtle" />
                    )}
                    {usernameState.status === 'free' && <Check className="w-4 h-4 text-pos" />}
                    {(usernameState.status === 'taken' ||
                      usernameState.status === 'invalid') && (
                      <X className="w-4 h-4 text-neg" />
                    )}
                  </span>
                </div>
                <p
                  id="username-hint"
                  className={`text-xs ${
                    usernameState.status === 'taken' || usernameState.status === 'invalid'
                      ? 'text-neg'
                      : usernameState.status === 'free'
                        ? 'text-pos'
                        : 'text-subtle'
                  }`}
                >
                  {usernameState.status === 'taken' || usernameState.status === 'invalid'
                    ? usernameState.reason
                    : usernameState.status === 'free'
                      ? 'That username is available.'
                      : USERNAME_RULE}
                </p>
              </div>
            </>
          )}

          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className={FIELD}
          />
          <input
            type="password"
            required
            minLength={6}
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            className={FIELD}
          />
          {signingUp && (
            <div className="space-y-1">
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Confirm password"
                className={FIELD}
              />
              {confirm !== '' && confirm !== password && (
                <p className="text-xs text-neg">The two passwords do not match.</p>
              )}
            </div>
          )}

          {message && (
            <p className={`text-sm ${message.kind === 'error' ? 'text-neg' : 'text-pos'}`}>
              {message.text}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-control bg-accent text-on-accent py-2 font-medium hover:bg-accent-strong disabled:opacity-50"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {signingUp ? 'Sign up' : 'Sign in'}
          </button>

          <p className="text-sm text-muted text-center">
            {signingUp ? 'Already have an account?' : 'No account yet?'}{' '}
            <button
              type="button"
              onClick={switchMode}
              className="text-accent hover:underline font-medium"
            >
              {signingUp ? 'Sign in' : 'Sign up'}
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}
