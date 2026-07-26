import type { StockQuote } from '../../types'

// World indices shown in the glance strip (Finance page and Home digest).
// Labels are ours — Yahoo's shortNames for indices are inconsistent
// ("DAX P", "OSEBX.OL").
export const INDICES: { symbol: string; label: string }[] = [
  { symbol: 'OSEBX.OL', label: 'Oslo Børs' },
  { symbol: '^GSPC', label: 'S&P 500' },
  { symbol: '^DJI', label: 'Dow Jones' },
  { symbol: '^IXIC', label: 'Nasdaq' },
  { symbol: '^BSESN', label: 'Sensex' },
  { symbol: '^FTSE', label: 'FTSE 100' },
  { symbol: '^GDAXI', label: 'DAX' },
  { symbol: '^N225', label: 'Nikkei 225' },
]

export const INDEX_SYMBOLS = INDICES.map((i) => i.symbol)

const indexValueFormat = new Intl.NumberFormat('nb-NO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export default function IndicesStrip({ quotes }: { quotes: Record<string, StockQuote> }) {
  return (
    // overscroll-x-contain stops the swipe chaining to the page; no negative
    // margin bleed — on iOS Safari that makes the whole page pannable.
    <div className="flex gap-3 overflow-x-auto overscroll-x-contain pb-1">
      {INDICES.map(({ symbol, label }) => {
        const quote = quotes[symbol]
        const changePct =
          quote && quote.previousClose
            ? ((quote.price - quote.previousClose) / quote.previousClose) * 100
            : null
        return (
          <div
            key={symbol}
            className="shrink-0 min-w-32 bg-white rounded-xl border border-stone-200 shadow-sm px-3 py-2"
          >
            <p className="text-xs text-stone-500 whitespace-nowrap">{label}</p>
            <p className="text-sm font-semibold tabular-nums">
              {quote ? indexValueFormat.format(quote.price) : '—'}
            </p>
            <p
              className={`text-xs font-medium tabular-nums ${
                changePct === null
                  ? 'text-stone-300'
                  : changePct > 0
                    ? 'text-emerald-600'
                    : changePct < 0
                      ? 'text-red-600'
                      : 'text-stone-400'
              }`}
            >
              {changePct === null
                ? ' '
                : `${changePct > 0 ? '▲' : changePct < 0 ? '▼' : ''} ${Math.abs(changePct).toFixed(2)} %`}
            </p>
          </div>
        )
      })}
    </div>
  )
}
