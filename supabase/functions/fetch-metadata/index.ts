// Supabase Edge Function: fetch-metadata
// Fetches a web page server-side (no browser CORS limits) and returns its
// title + description from Open Graph / standard meta tags.
// Deploy: npx supabase functions deploy fetch-metadata
// (or paste this file into Dashboard → Edge Functions → Deploy new function)

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .trim()
}

// Matches <meta property="og:title" content="..."> with attributes in
// either order.
function getMetaContent(html: string, name: string): string | null {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']+)["']`,
      'i',
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${name}["']`,
      'i',
    ),
  ]
  for (const re of patterns) {
    const match = html.match(re)
    if (match) return decodeEntities(match[1])
  }
  return null
}

function getTitleTag(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i)
  return match ? decodeEntities(match[1]) : null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  let url: string
  try {
    const body = await req.json()
    url = body.url
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return json({ error: 'Invalid URL' }, 400)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return json({ error: 'Only http(s) URLs allowed' }, 400)
  }

  try {
    const res = await fetch(parsed.href, {
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
      headers: {
        // Some sites (IMDb included) refuse requests without a browser-like UA.
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    })
    if (!res.ok) return json({ title: null, description: null })

    // Meta tags live in <head>; 300 kB is plenty and caps memory/time.
    const html = (await res.text()).slice(0, 300_000)

    const title = getMetaContent(html, 'og:title') ?? getTitleTag(html)
    const description =
      getMetaContent(html, 'og:description') ?? getMetaContent(html, 'description')

    return json({ title, description })
  } catch {
    // Timeout, DNS failure, TLS error — metadata is best-effort.
    return json({ title: null, description: null })
  }
})
