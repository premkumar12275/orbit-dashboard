// URL helpers: classification and display metadata for saved links.
// All link parsing lives here — components never parse URLs themselves.
import type { ItemKind } from '../types'

const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']

export function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname.includes('.')) return null
    return url.href
  } catch {
    return null
  }
}

export function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function getYouTubeId(url: string): string | null {
  try {
    const u = new URL(url)
    if (!YOUTUBE_HOSTS.includes(u.hostname)) return null
    if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null
    if (u.pathname === '/watch') return u.searchParams.get('v')
    const shortsMatch = u.pathname.match(/^\/(shorts|embed|live)\/([\w-]+)/)
    return shortsMatch ? shortsMatch[2] : null
  } catch {
    return null
  }
}

export function classifyUrl(url: string): ItemKind {
  return getYouTubeId(url) ? 'youtube' : 'link'
}

export function getYouTubeThumbnail(url: string): string | null {
  const id = getYouTubeId(url)
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null
}

export function getFaviconUrl(url: string): string | null {
  const domain = getDomain(url)
  return domain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
    : null
}

export function parseTags(raw: string): string[] {
  return raw
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .filter((t, i, arr) => arr.indexOf(t) === i)
}
