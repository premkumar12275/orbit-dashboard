import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useStockHistory } from '../../hooks/useStockHistory'
import PriceChart from './PriceChart'
import { formatCompact, formatPlain, formatPrice, formatSignedPct } from './format'
import type { StockQuote, StockRange } from '../../types'

const RANGES: { value: StockRange; label: string }[] = [
  { value: '1d', label: '1D' },
  { value: '5d', label: '5D' },
  { value: '1mo', label: '1M' },
  { value: '6mo', label: '6M' },
  { value: 'ytd', label: 'YTD' },
  { value: '1y', label: '1Y' },
  { value: '5y', label: '5Y' },
  { value: 'max', label: 'All' },
]

interface StockDetailProps {
  symbol: string
  quote: StockQuote | undefined
}

export default function StockDetail({ symbol, quote }: StockDetailProps) {
  const [range, setRange] = useState<StockRange>('1d')
  const { history, loading, error } = useStockHistory(symbol, range)

  const currency = history?.currency ?? quote?.currency ?? null
  const points = history?.points ?? []
  const latest = quote?.price ?? (points.length > 0 ? points[points.length - 1].c : null)

  // Change is always measured over the *selected* range, from the close the
  // range opened at — so "1D" reads as today's move and "5Y" as five years'.
  const baseline = history?.baseline ?? null
  const changePct =
    latest !== null && baseline ? ((latest - baseline) / baseline) * 100 : null
  const changeAbs = latest !== null && baseline ? latest - baseline : null

  const rangeLabel = RANGES.find((r) => r.value === range)?.label ?? range
  const stats = history?.stats

  return (
    <div className="bg-canvas px-4 py-5 sm:px-6 space-y-4">
      {/* One filter row, above everything it scopes. */}
      <div className="flex flex-wrap items-center gap-1.5">
        {RANGES.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setRange(value)}
            aria-pressed={range === value}
            className={`rounded-control px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
              range === value
                ? 'bg-accent text-on-accent'
                : 'text-muted hover:bg-raised hover:text-ink-soft'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Hero: sans face and proportional figures — a display serif or
          tabular digits both read as decoration at this size. */}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {latest !== null && (
          <span className="text-3xl font-semibold tracking-tight">
            {formatPrice(latest, currency)}
          </span>
        )}
        {changePct !== null && changeAbs !== null && (
          <span
            className={`text-sm font-medium ${
              changePct > 0 ? 'text-pos' : changePct < 0 ? 'text-neg' : 'text-muted'
            }`}
          >
            {changeAbs > 0 ? '+' : ''}
            {formatPlain(changeAbs)} ({formatSignedPct(changePct)})
          </span>
        )}
        <span className="text-xs text-subtle">over {rangeLabel}</span>
      </div>

      {error ? (
        <p className="text-sm text-neg py-8">{error}</p>
      ) : points.length === 0 && loading ? (
        <div className="flex items-center justify-center" style={{ height: 268 }}>
          <Loader2 className="w-5 h-5 animate-spin text-subtle" />
        </div>
      ) : points.length === 0 ? (
        <p className="text-sm text-subtle py-8">No price history for this range.</p>
      ) : (
        <PriceChart
          points={points}
          baseline={baseline}
          range={range}
          currency={currency}
          symbol={symbol}
          dimmed={loading}
        />
      )}

      {stats && (
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 pt-1">
          <Stat label="Previous close" value={fmt(stats.previousClose, currency)} />
          <Stat label="Open" value={fmt(stats.open, currency)} />
          <Stat
            label="Volume"
            value={stats.volume !== null ? formatCompact(stats.volume) : '—'}
          />
          <Stat label="Day's range" value={rangeText(stats.dayLow, stats.dayHigh)} />
          <Stat
            label="52 week range"
            value={rangeText(stats.fiftyTwoWeekLow, stats.fiftyTwoWeekHigh)}
          />
          <Stat
            label="Avg. volume (3M)"
            value={history?.avgVolume ? formatCompact(history.avgVolume) : '—'}
          />
        </dl>
      )}
    </div>
  )
}

function fmt(value: number | null, currency: string | null): string {
  return value !== null ? formatPrice(value, currency) : '—'
}

function rangeText(low: number | null, high: number | null): string {
  if (low === null || high === null) return '—'
  return `${formatPlain(low)} – ${formatPlain(high)}`
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-subtle truncate">{label}</dt>
      <dd className="text-sm font-medium tabular-nums truncate">{value}</dd>
    </div>
  )
}
