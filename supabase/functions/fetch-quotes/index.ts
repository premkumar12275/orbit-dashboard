// Supabase Edge Function: fetch-quotes
// Proxies Yahoo Finance's public endpoints server-side (they have no CORS
// headers for browsers). Two actions:
//   { action: 'search', query: 'apple' }      → matching symbols
//   { action: 'quotes', symbols: ['AAPL', 'EQNR.OL'] } → current prices
// Deploy: npx supabase functions deploy fetch-quotes

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const UA_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

interface YahooSearchQuote {
  symbol?: string
  shortname?: string
  longname?: string
  exchDisp?: string
  quoteType?: string
}

async function search(query: string): Promise<Response> {
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=8&newsCount=0`
  const res = await fetch(url, { headers: UA_HEADERS, signal: AbortSignal.timeout(6000) })
  if (!res.ok) return json({ results: [] })
  const data = await res.json()
  const results = ((data.quotes ?? []) as YahooSearchQuote[])
    .filter((q) => q.symbol && q.quoteType !== 'OPTION' && q.quoteType !== 'FUTURE')
    .map((q) => ({
      symbol: q.symbol,
      name: q.shortname ?? q.longname ?? q.symbol,
      exchange: q.exchDisp ?? '',
    }))
  return json({ results })
}

async function fetchQuote(symbol: string) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`
    const res = await fetch(url, { headers: UA_HEADERS, signal: AbortSignal.timeout(6000) })
    if (!res.ok) return null
    const data = await res.json()
    const meta = data.chart?.result?.[0]?.meta
    if (!meta || typeof meta.regularMarketPrice !== 'number') return null
    return {
      symbol,
      price: meta.regularMarketPrice as number,
      previousClose: (meta.chartPreviousClose ?? meta.previousClose ?? null) as number | null,
      currency: (meta.currency ?? null) as string | null,
      name: (meta.shortName ?? null) as string | null,
    }
  } catch {
    return null
  }
}

async function quotes(symbols: string[]): Promise<Response> {
  // Room for the 8-index glance strip plus a healthy watchlist.
  const unique = [...new Set(symbols)].slice(0, 40)
  const results = await Promise.all(unique.map(fetchQuote))
  return json({ quotes: results.filter((q) => q !== null) })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  let body: { action?: string; query?: string; symbols?: string[] }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  if (body.action === 'search' && typeof body.query === 'string' && body.query.trim()) {
    return search(body.query.trim())
  }
  if (body.action === 'quotes' && Array.isArray(body.symbols) && body.symbols.length > 0) {
    return quotes(body.symbols.filter((s): s is string => typeof s === 'string'))
  }
  return json({ error: 'Expected action "search" with query, or "quotes" with symbols' }, 400)
})
