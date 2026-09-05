// Supabase Edge Function: fetch-quotes
// Proxies Yahoo Finance's public endpoints server-side (they have no CORS
// headers for browsers). Three actions:
//   { action: 'search', query: 'apple' }      → matching symbols
//   { action: 'quotes', symbols: ['AAPL', 'EQNR.OL'] } → current prices
//   { action: 'history', symbol: 'AAPL', range: '1mo' } → price series + stats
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

// Interval per range, chosen so every range lands between ~80 and ~260 points:
// enough to show shape, few enough to draw as a path without thinning.
const RANGE_INTERVALS: Record<string, string> = {
  '1d': '5m',
  '5d': '15m',
  '1mo': '1d',
  '6mo': '1d',
  ytd: '1d',
  '1y': '1d',
  '5y': '1wk',
  max: '1mo',
}

// deno-lint-ignore no-explicit-any
async function chart(symbol: string, range: string, interval: string): Promise<any> {
  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}` +
    `?range=${range}&interval=${interval}`
  const res = await fetch(url, { headers: UA_HEADERS, signal: AbortSignal.timeout(9000) })
  if (!res.ok) throw new Error(`Yahoo returned ${res.status}`)
  const data = await res.json()
  const result = data.chart?.result?.[0]
  if (!result?.meta) throw new Error('No chart data for that symbol')
  return result
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

async function history(symbol: string, range: string): Promise<Response> {
  const interval = RANGE_INTERVALS[range]
  if (!interval) return json({ error: `Unsupported range "${range}"` }, 400)

  // Three requests in parallel, because this endpoint reports
  // `chartPreviousClose` and the opening bar *relative to the requested range*
  // — on a 1y chart they are a year old:
  //   series  → drives the plot
  //   day     → today-stats (open, day range, volume, previous close), shown
  //             unchanged whichever range is selected
  //   quarter → 3 months of daily bars, the only honest source for an average
  //             *daily* volume (averaging a range's own bars would give a
  //             per-5-minute figure on 1D and a per-week figure on 5Y).
  //             Best-effort: a failure here must not lose the chart.
  const [series, today, quarter] = await Promise.all([
    chart(symbol, range, interval),
    range === '1d' ? null : chart(symbol, '1d', '5m'),
    chart(symbol, '3mo', '1d').catch(() => null),
  ])
  const day = today ?? series
  const meta = series.meta

  const stamps: number[] = series.timestamp ?? []
  const bar = series.indicators?.quote?.[0] ?? {}
  const closes: (number | null)[] = bar.close ?? []

  // Yahoo pads the series with nulls at gaps (holidays, halts). Drop them
  // rather than interpolating — an invented price is worse than a shorter line.
  const points: { t: number; c: number }[] = []
  for (let i = 0; i < stamps.length; i++) {
    const close = num(closes[i])
    if (close !== null) points.push({ t: stamps[i] * 1000, c: close })
  }

  // Day's open: first real bar of the 1d series. Yahoo's meta has no open.
  const opens: (number | null)[] = day.indicators?.quote?.[0]?.open ?? []
  const open = opens.find((v) => num(v) !== null) ?? null

  // Yahoo's own "Avg. Volume" sits behind the crumb-authenticated quoteSummary
  // endpoint (401 without one), so it is recomputed here from three months of
  // daily bars — the same window Yahoo uses.
  const dailyVolumes = ((quarter?.indicators?.quote?.[0]?.volume ?? []) as (number | null)[])
    .filter((v): v is number => num(v) !== null && v > 0)
  const avgVolume = dailyVolumes.length
    ? Math.round(dailyVolumes.reduce((sum, v) => sum + v, 0) / dailyVolumes.length)
    : null

  return json({
    history: {
      symbol,
      range,
      interval,
      points,
      currency: meta.currency ?? null,
      name: meta.longName ?? meta.shortName ?? null,
      // Close immediately before the range starts: the chart's reference line
      // and the baseline for the change shown over the selected period.
      baseline: num(meta.chartPreviousClose) ?? num(meta.previousClose),
      avgVolume,
      stats: {
        previousClose: num(day.meta.chartPreviousClose) ?? num(day.meta.previousClose),
        open: num(open),
        dayHigh: num(day.meta.regularMarketDayHigh),
        dayLow: num(day.meta.regularMarketDayLow),
        volume: num(day.meta.regularMarketVolume),
        fiftyTwoWeekHigh: num(meta.fiftyTwoWeekHigh),
        fiftyTwoWeekLow: num(meta.fiftyTwoWeekLow),
      },
    },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  let body: {
    action?: string
    query?: string
    symbols?: string[]
    symbol?: string
    range?: string
  }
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
  if (body.action === 'history' && typeof body.symbol === 'string' && body.symbol.trim()) {
    try {
      return await history(body.symbol.trim(), body.range ?? '1mo')
    } catch (err) {
      return json({ error: `Could not load history: ${err}` }, 502)
    }
  }
  return json(
    { error: 'Expected action "search", "quotes", or "history"' },
    400,
  )
})
