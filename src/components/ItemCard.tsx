import { useState, type FormEvent } from 'react'
import { ExternalLink, Loader2, Pencil, Trash2 } from 'lucide-react'
import { getFaviconUrl, getYouTubeThumbnail, parseTags } from '../utils/links'
import Highlight from './Highlight'
import type { Item, NewItem } from '../types'
import type { SaveResult } from '../hooks/useItems'

interface ItemCardProps {
  item: Item
  searchWords: string[]
  onEdit: (id: string, changes: Partial<NewItem>) => Promise<SaveResult>
  onDelete: (id: string) => void
  onTagClick: (tag: string) => void
}

export default function ItemCard({
  item,
  searchWords,
  onEdit,
  onDelete,
  onTagClick,
}: ItemCardProps) {
  const [confirming, setConfirming] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftDescription, setDraftDescription] = useState('')
  const [draftTags, setDraftTags] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const thumbnail = item.kind === 'youtube' ? getYouTubeThumbnail(item.url) : null
  const favicon = getFaviconUrl(item.url)

  function startEditing() {
    setDraftTitle(item.title ?? '')
    setDraftDescription(item.description ?? '')
    setDraftTags(item.tags.join(', '))
    setEditError(null)
    setEditing(true)
    setConfirming(false)
  }

  async function handleEditSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setEditError(null)
    const { error } = await onEdit(item.id, {
      title: draftTitle.trim() || null,
      description: draftDescription.trim() || null,
      tags: parseTags(draftTags),
    })
    setBusy(false)
    if (error) setEditError(error.message)
    else setEditing(false)
  }

  return (
    <div className="group bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden flex flex-col hover:shadow-md transition-shadow">
      {thumbnail && (
        <a href={item.url} target="_blank" rel="noopener noreferrer">
          <img
            src={thumbnail}
            alt=""
            loading="lazy"
            className="w-full aspect-video object-cover"
          />
        </a>
      )}

      {editing ? (
        <form onSubmit={handleEditSubmit} className="p-4 space-y-2">
          <p className="text-xs text-stone-400 truncate">{item.url}</p>
          <input
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Name"
            autoFocus
            className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <textarea
            value={draftDescription}
            onChange={(e) => setDraftDescription(e.target.value)}
            placeholder="Description"
            rows={3}
            className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
          <input
            value={draftTags}
            onChange={(e) => setDraftTags(e.target.value)}
            placeholder="Tags, comma separated"
            className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {editError && <p className="text-sm text-red-600">{editError}</p>}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-sm text-stone-500 hover:underline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-1 rounded-full bg-indigo-600 text-white px-4 py-1.5 text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save
            </button>
          </div>
        </form>
      ) : (
        <div className="p-4 flex flex-col gap-2 flex-1">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-2 hover:text-indigo-600"
          >
            {favicon && !thumbnail && (
              <img src={favicon} alt="" className="w-5 h-5 mt-0.5 rounded" />
            )}
            {/* min-w-0 lets this flex child shrink below the min-content
                width of a long unbroken URL; line-clamp caps it at two
                lines with an ellipsis so untitled links (which render their
                raw URL) can never stretch the card. */}
            <span className="min-w-0 font-medium leading-snug break-words line-clamp-2">
              <Highlight text={item.title || item.domain || item.url} words={searchWords} />
            </span>
            <ExternalLink className="w-3.5 h-3.5 mt-1 shrink-0 text-stone-300 group-hover:text-indigo-400" />
          </a>

          {item.description && (
            <p className="text-sm text-stone-500 leading-snug break-words line-clamp-3">
              <Highlight text={item.description} words={searchWords} />
            </p>
          )}

          {item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => onTagClick(tag)}
                  className="max-w-full truncate text-xs bg-indigo-50 text-indigo-700 rounded-full px-2 py-0.5 hover:bg-indigo-100"
                >
                  #<Highlight text={tag} words={searchWords} />
                </button>
              ))}
            </div>
          )}

          <div className="mt-auto pt-2 flex items-center justify-between text-xs text-stone-400">
            <span className="min-w-0 truncate">
              <Highlight text={item.domain ?? ''} words={searchWords} /> ·{' '}
              {new Date(item.created_at).toLocaleDateString('nb-NO')}
            </span>
            {confirming ? (
              <span className="flex items-center gap-2">
                <button
                  onClick={() => onDelete(item.id)}
                  className="text-red-600 font-medium hover:underline"
                >
                  Delete
                </button>
                <button onClick={() => setConfirming(false)} className="hover:underline">
                  Cancel
                </button>
              </span>
            ) : (
              <span className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={startEditing}
                  title="Edit"
                  className="p-1 rounded hover:bg-indigo-50 hover:text-indigo-600"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setConfirming(true)}
                  title="Delete"
                  className="p-1 rounded hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
