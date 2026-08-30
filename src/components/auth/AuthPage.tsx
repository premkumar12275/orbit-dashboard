import { useState, type FormEvent } from 'react'
import { BrainCircuit, Loader2 } from 'lucide-react'
import { signIn, signUp } from '../../services/storageService'

type Mode = 'signin' | 'signup'
type Message = { kind: 'error' | 'info'; text: string }

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<Message | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const action = mode === 'signin' ? signIn : signUp
    const { data, error } = await action(email, password)
    if (error) {
      setMessage({ kind: 'error', text: error.message })
    } else if (mode === 'signup' && !data.session) {
      setMessage({
        kind: 'info',
        text: 'Account created. Check your email for a confirmation link, then sign in.',
      })
      setMode('signin')
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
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
            {mode === 'signin' ? 'Sign in' : 'Create your account'}
          </h2>

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-control border border-line-strong px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            className="w-full rounded-control border border-line-strong px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
          />

          {message && (
            <p
              className={`text-sm ${
                message.kind === 'error' ? 'text-neg' : 'text-pos'
              }`}
            >
              {message.text}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-control bg-accent text-on-accent py-2 font-medium hover:bg-accent-strong disabled:opacity-50"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'signin' ? 'Sign in' : 'Sign up'}
          </button>

          <p className="text-sm text-muted text-center">
            {mode === 'signin' ? 'No account yet?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin')
                setMessage(null)
              }}
              className="text-accent hover:underline font-medium"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}
