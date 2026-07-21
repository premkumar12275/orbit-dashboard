// Best-effort metadata lookup for saved links, used to auto-fill name and
// description. YouTube uses the public oEmbed endpoint (CORS-enabled, no key).
// Everything else goes through the fetch-metadata Edge Function, since
// browsers can't read arbitrary sites directly (CORS).
import { fetchPageMetadata } from './storageService'
import type { ItemKind } from '../types'

export interface LinkMetadata {
  title: string | null
  description: string | null
}

const EMPTY: LinkMetadata = { title: null, description: null }

export async function fetchLinkMetadata(url: string, kind: ItemKind): Promise<LinkMetadata> {
  return kind === 'youtube' ? fetchYouTubeMetadata(url) : fetchGenericMetadata(url)
}

async function fetchYouTubeMetadata(url: string): Promise<LinkMetadata> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
    )
    if (!res.ok) return EMPTY
    const data: { title?: string; author_name?: string } = await res.json()
    return {
      title: data.title ?? null,
      description: data.author_name ? `YouTube video by ${data.author_name}` : null,
    }
  } catch {
    return EMPTY
  }
}

async function fetchGenericMetadata(url: string): Promise<LinkMetadata> {
  try {
    const { data, error } = await fetchPageMetadata(url)
    if (error || !data) return EMPTY
    return { title: data.title ?? null, description: data.description ?? null }
  } catch {
    return EMPTY
  }
}
