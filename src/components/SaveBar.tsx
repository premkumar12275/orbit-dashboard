import { useState, type FormEvent } from 'react'
import { Link2, Loader2, Plus, X } from 'lucide-react'
import { classifyUrl, getDomain, normalizeUrl, parseTags } from '../utils/links'
import { fetchLinkMetadata } from '../services/metadataService'
import type { NewItem } from '../types'
import type { SaveResult } from '../hooks/useItems'

interface SaveBarProps {
  onSave: (item: NewItem) => Promise<SaveResult>
}

export default function SaveBar({ onSave }: SaveBarProps) {
  const [url, setUrl] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function reset() {
    setUrl('')
    setTitle('')
    setDescription('')
    setTags('')
    setExpanded(false)
    setError(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const normalized = normalizeUrl(url)
    if (!normalized) {
      setError('That does not look like a valid link.')
      return
    }
    setBusy(true)
    const kind = classifyUrl(normalized)

    // Auto-fill name/description from the link itself for fields left
    // empty — whatever the user typed always wins.
    let autoTitle: string | null = null
    let autoDescription: string | null = null
    if (!title.trim() || !description.trim()) {
      const meta = await fetchLinkMetadata(normalized, kind)
      autoTitle = meta.title
      autoDescription = meta.description
    }

    const { error: saveError } = await onSave({
      url: normalized,
      kind,
      domain: getDomain(normalized),
      title: title.trim() || autoTitle,
      description: description.trim() || autoDescription,
      tags: parseTags(tags),
    })
    setBusy(false)
    if (saveError) setError(saveError.message)
    else reset()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl shadow-sm border border-stone-200 p-4 space-y-3"
    >
      <div className="flex items-center gap-2">
        <Link2 className="w-5 h-5 text-stone-400 shrink-0" />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste any link to save it…"
          className="flex-1 min-w-0 px-2 py-2 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="text-sm text-stone-500 hover:text-indigo-600 shrink-0 hidden sm:inline"
        >
          {expanded ? 'Hide details' : 'Add details'}
        </button>
        <button
          type="submit"
          disabled={busy || !url.trim()}
          className="flex items-center gap-1 rounded-full bg-indigo-600 text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700 disabled:opacity-40 shrink-0"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Save
        </button>
      </div>

      {expanded && (
        <div className="grid gap-2 sm:grid-cols-2 pt-2 border-t border-stone-100">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Name (optional)"
            className="rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags, comma separated (optional)"
            className="rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            rows={2}
            className="sm:col-span-2 rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
        </div>
      )}

      {error && (
        <p className="flex items-center gap-1 text-sm text-red-600">
          <X className="w-4 h-4" /> {error}
        </p>
      )}
    </form>
  )
}
