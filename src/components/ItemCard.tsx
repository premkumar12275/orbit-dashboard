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
    <div className="group bg-surface rounded-card shadow-card overflow-hidden flex flex-col hover:shadow-card-hover transition-shadow">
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
          <p className="text-xs text-subtle truncate">{item.url}</p>
          <input
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Name"
            autoFocus
            className="w-full rounded-control border border-line px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <textarea
            value={draftDescription}
            onChange={(e) => setDraftDescription(e.target.value)}
            placeholder="Description"
            rows={3}
            className="w-full rounded-control border border-line px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent resize-none"
          />
          <input
            value={draftTags}
            onChange={(e) => setDraftTags(e.target.value)}
            placeholder="Tags, comma separated"
            className="w-full rounded-control border border-line px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
          {editError && <p className="text-sm text-neg">{editError}</p>}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-sm text-muted hover:underline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-1 rounded-full bg-accent text-on-accent px-4 py-1.5 text-sm font-medium hover:bg-accent-strong disabled:opacity-50"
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
            className="flex items-start gap-2 hover:text-accent"
          >
            {favicon && !thumbnail && (
              <img src={favicon} alt="" className="w-5 h-5 mt-0.5 rounded-control" />
            )}
            {/* min-w-0 lets this flex child shrink below the min-content
                width of a long unbroken URL; line-clamp caps it at two
                lines with an ellipsis so untitled links (which render their
                raw URL) can never stretch the card. */}
            <span className="min-w-0 font-medium leading-snug break-words line-clamp-2">
              <Highlight text={item.title || item.domain || item.url} words={searchWords} />
            </span>
            <ExternalLink className="w-3.5 h-3.5 mt-1 shrink-0 text-faint group-hover:text-accent-light" />
          </a>

          {item.description && (
            <p className="text-sm text-muted leading-snug break-words line-clamp-3">
              <Highlight text={item.description} words={searchWords} />
            </p>
          )}

          {item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => onTagClick(tag)}
                  className="max-w-full truncate text-xs bg-accent-soft text-accent-strong rounded-full px-2 py-0.5 hover:bg-accent-soft"
                >
                  #<Highlight text={tag} words={searchWords} />
                </button>
              ))}
            </div>
          )}

          <div className="mt-auto pt-2 flex items-center justify-between text-xs text-subtle">
            <span className="min-w-0 truncate">
              <Highlight text={item.domain ?? ''} words={searchWords} /> ·{' '}
              {new Date(item.created_at).toLocaleDateString('nb-NO')}
            </span>
            {confirming ? (
              <span className="flex items-center gap-2">
                <button
                  onClick={() => onDelete(item.id)}
                  className="text-neg font-medium hover:underline"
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
                  className="p-1 rounded-control hover:bg-accent-soft hover:text-accent"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setConfirming(true)}
                  title="Delete"
                  className="p-1 rounded-control hover:bg-neg-soft hover:text-neg"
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
