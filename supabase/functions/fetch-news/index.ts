// Supabase Edge Function: fetch-news
// Fetches news RSS server-side (no key, no browser CORS limits) and returns
// parsed headlines. Primary source is Google News (aggregated, multi-source);
// requests from cloud IPs in the EU can get Google's cookie-consent redirect
// instead of the feed, so we send the known consent cookies and fall back to
// BBC's open RSS feeds if Google still yields nothing.
// Body: { category: 'top' | 'world' | ... , debug?: true }
// Deploy: npx supabase functions deploy fetch-news

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Google News topic codes per category; 'top' uses the base feed.
const TOPICS: Record<string, string | null> = {
  top: null,
  world: 'WORLD',
  business: 'BUSINESS',
  technology: 'TECHNOLOGY',
  science: 'SCIENCE',
  sports: 'SPORTS',
  health: 'HEALTH',
}

// BBC fallbacks (open feeds, no consent gating).
const FALLBACK_FEEDS: Record<string, { url: string; source: string }> = {
  top: { url: 'https://feeds.bbci.co.uk/news/rss.xml', source: 'BBC News' },
  world: { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', source: 'BBC News' },
  business: { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', source: 'BBC News' },
  technology: { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', source: 'BBC News' },
  science: {
    url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
    source: 'BBC News',
  },
  sports: { url: 'https://feeds.bbci.co.uk/sport/rss.xml', source: 'BBC Sport' },
  health: { url: 'https://feeds.bbci.co.uk/news/health/rss.xml', source: 'BBC News' },
}

const EDITION = 'hl=en-US&gl=US&ceid=US:en'
const MAX_ARTICLES = 30

const FETCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/rss+xml, application/xml, text/xml, */*',
  // Pre-accepted Google consent cookies — without these, EU-region cloud IPs
  // get an HTML consent page instead of the RSS feed.
  Cookie: 'CONSENT=YES+cb.20240101-00-p0.en+FX+000; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg',
}

interface Article {
  title: string
  link: string
  source: string
  publishedAt: string
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .trim()
}

function tag(itemXml: string, name: string): string | null {
  const match = itemXml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'))
  return match ? decodeEntities(match[1]) : null
}

function parseItems(xml: string, defaultSource: string | null): Article[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .slice(0, MAX_ARTICLES)
    .map((match) => {
      const item = match[1]
      const source = tag(item, 'source') ?? defaultSource ?? ''
      let title = tag(item, 'title') ?? ''
      // Google News appends " - Source" to titles; the <source> tag is cleaner.
      if (source && title.endsWith(` - ${source}`)) {
        title = title.slice(0, -(source.length + 3))
      }
      return {
        title,
        link: tag(item, 'link') ?? '',
        source,
        publishedAt: tag(item, 'pubDate') ?? '',
      }
    })
    .filter((a) => a.title && a.link)
}

async function fetchFeed(
  url: string,
  defaultSource: string | null,
  timeoutMs: number,
): Promise<{ articles: Article[]; status: number; snippet: string }> {
  try {
    const res = await fetch(url, {
      headers: FETCH_HEADERS,
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const body = await res.text()
    return {
      articles: res.ok ? parseItems(body, defaultSource) : [],
      status: res.status,
      snippet: body.slice(0, 300),
    }
  } catch (err) {
    return { articles: [], status: 0, snippet: String(err) }
  }
}

// Warm-instance cache: repeat requests within the TTL skip the feed fetch
// entirely. (Each edge instance has its own copy; cold starts refetch.)
const CACHE_TTL_MS = 5 * 60_000
const cache = new Map<string, { articles: Article[]; at: number }>()

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  let category = 'top'
  let debug = false
  try {
    const body = await req.json()
    if (typeof body.category === 'string' && body.category in TOPICS) {
      category = body.category
    }
    debug = body.debug === true
  } catch {
    // No/invalid body → top stories.
  }

  const cached = cache.get(category)
  if (!debug && cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return json({ articles: cached.articles })
  }

  const topic = TOPICS[category]
  const googleUrl = topic
    ? `https://news.google.com/rss/headlines/section/topic/${topic}?${EDITION}`
    : `https://news.google.com/rss?${EDITION}`
  const fallback = FALLBACK_FEEDS[category]

  // Fetch both in parallel — Google (aggregated, preferred when it works, but
  // it 503s cloud IPs and mustn't stall the response: short timeout) and BBC
  // (fast, reliable fallback).
  const [google, bbc] = await Promise.all([
    fetchFeed(googleUrl, null, 3000),
    fetchFeed(fallback.url, fallback.source, 6000),
  ])
  const articles = google.articles.length > 0 ? google.articles : bbc.articles
  if (articles.length > 0) {
    cache.set(category, { articles, at: Date.now() })
  }

  if (debug) {
    return json({
      articles,
      debug: {
        google: { url: googleUrl, status: google.status, snippet: google.snippet },
        bbc: { url: fallback.url, status: bbc.status, snippet: bbc.snippet.slice(0, 100) },
      },
    })
  }
  return json({ articles })
})
