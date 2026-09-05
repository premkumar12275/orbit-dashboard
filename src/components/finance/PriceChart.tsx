import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatPlain, formatPrice } from './format'
import type { StockHistoryPoint, StockRange } from '../../types'

// Plot geometry. `bottom` reserves the x-axis band inside the SVG so the tick
// labels are part of the chart's own height — the container never has to
// scroll to reveal them.
const PAD = { top: 12, right: 12, bottom: 24, left: 58 }
const PLOT_HEIGHT = 232
const HEIGHT = PLOT_HEIGHT + PAD.top + PAD.bottom

interface PriceChartProps {
  points: StockHistoryPoint[]
  /** Close before the range began — drawn as a reference threshold. */
  baseline: number | null
  range: StockRange
  currency: string | null
  symbol: string
  /** True while a new range loads: the current series holds, dimmed. */
  dimmed: boolean
}

// Intraday ranges are labelled by clock time; everything longer by date.
function tickLabel(ms: number, range: StockRange): string {
  const d = new Date(ms)
  if (range === '1d') {
    return d.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })
  }
  if (range === '5d') {
    return d.toLocaleDateString('nb-NO', { weekday: 'short' })
  }
  if (range === '5y' || range === 'max') {
    return String(d.getFullYear())
  }
  return d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' })
}

function readoutLabel(ms: number, range: StockRange): string {
  const d = new Date(ms)
  const intraday = range === '1d' || range === '5d'
  return d.toLocaleString('nb-NO', {
    day: 'numeric',
    month: 'short',
    year: intraday ? undefined : 'numeric',
    hour: intraday ? '2-digit' : undefined,
    minute: intraday ? '2-digit' : undefined,
  })
}

export default function PriceChart({
  points,
  baseline,
  range,
  currency,
  symbol,
  dimmed,
}: PriceChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [cursor, setCursor] = useState<number | null>(null)

  // Real pixel width (rather than a scaled viewBox) keeps strokes exactly 2px
  // at any container size and makes the pointer maths trivial.
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // A new series invalidates any held cursor position.
  useEffect(() => setCursor(null), [points])

  const geometry = useMemo(() => {
    if (points.length === 0 || width === 0) return null
    const plotW = Math.max(1, width - PAD.left - PAD.right)

    const closes = points.map((p) => p.c)
    let min = Math.min(...closes)
    let max = Math.max(...closes)
    // Keep the reference line inside the frame — a threshold you cannot see is
    // not a threshold.
    if (baseline !== null) {
      min = Math.min(min, baseline)
      max = Math.max(max, baseline)
    }
    if (max === min) {
      // A perfectly flat series would divide by zero; give it a nominal band.
      const nudge = Math.abs(max) * 0.01 || 1
      min -= nudge
      max += nudge
    } else {
      const headroom = (max - min) * 0.08
      max += headroom
      // Padding below a near-zero low (a decades-long "All" range starts in
      // cents) would otherwise put a negative price on the axis.
      min = min >= 0 ? Math.max(0, min - headroom) : min - headroom
    }

    // Bars are spaced evenly by index rather than by clock time, so overnight
    // gaps and weekends do not tear holes in the line.
    const x = (i: number) =>
      PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW)
    const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * PLOT_HEIGHT

    const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)} ${y(p.c)}`).join(' ')
    const area = `${line} L${x(points.length - 1)} ${PAD.top + PLOT_HEIGHT} L${x(0)} ${
      PAD.top + PLOT_HEIGHT
    } Z`

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => min + (max - min) * f)
    const tickCount = Math.max(2, Math.min(6, Math.floor(plotW / 110)))
    const xTicks = Array.from({ length: tickCount }, (_, k) =>
      Math.round((k / (tickCount - 1)) * (points.length - 1)),
    )

    return { plotW, min, max, x, y, line, area, yTicks, xTicks }
  }, [points, width, baseline])

  const last = points.length > 0 ? points[points.length - 1] : null
  const rising = last !== null && baseline !== null ? last.c >= baseline : true
  // Polarity, not identity: the series takes the up/down semantic tokens, which
  // are already tuned for both themes. The sign is also stated in text above
  // the chart, so colour is never the only encoding.
  const stroke = rising ? 'var(--pos)' : 'var(--neg)'
  const gradientId = `price-fill-${symbol.replace(/[^a-zA-Z0-9]/g, '')}-${rising ? 'up' : 'dn'}`

  const moveCursor = useCallback(
    (clientX: number) => {
      if (!geometry || !wrapRef.current) return
      const box = wrapRef.current.getBoundingClientRect()
      const ratio = (clientX - box.left - PAD.left) / geometry.plotW
      const index = Math.round(ratio * (points.length - 1))
      setCursor(Math.max(0, Math.min(points.length - 1, index)))
    },
    [geometry, points.length],
  )

  function handleKeyDown(e: React.KeyboardEvent) {
    if (points.length === 0) return
    const current = cursor ?? points.length - 1
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const step = e.key === 'ArrowLeft' ? -1 : 1
      setCursor(Math.max(0, Math.min(points.length - 1, current + step)))
    } else if (e.key === 'Home') {
      e.preventDefault()
      setCursor(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      setCursor(points.length - 1)
    } else if (e.key === 'Escape') {
      setCursor(null)
    }
  }

  const active = cursor !== null && geometry ? points[cursor] : null
  const changeFromBaseline =
    last && baseline ? ((last.c - baseline) / baseline) * 100 : null

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      role="img"
      aria-label={
        last
          ? `${symbol} price chart over ${range}. ` +
            `From ${formatPlain(points[0].c)} to ${formatPlain(last.c)}` +
            (changeFromBaseline !== null
              ? `, ${changeFromBaseline >= 0 ? 'up' : 'down'} ${Math.abs(
                  changeFromBaseline,
                ).toFixed(2)} percent.`
              : '.') +
            ' Use the arrow keys to read individual points.'
          : `${symbol} price chart — no data.`
      }
      onKeyDown={handleKeyDown}
      onPointerMove={(e) => moveCursor(e.clientX)}
      onPointerLeave={() => setCursor(null)}
      className={`relative w-full outline-none rounded-control focus-visible:ring-2 focus-visible:ring-accent transition-opacity ${
        dimmed ? 'opacity-40' : 'opacity-100'
      }`}
      style={{ height: HEIGHT }}
    >
      {geometry && (
        <svg width={width} height={HEIGHT} className="block">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Grid: solid hairlines one shade off the surface, never dashed. */}
          {geometry.yTicks.map((value) => (
            <g key={value}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={geometry.y(value)}
                y2={geometry.y(value)}
                stroke="var(--line)"
                strokeWidth="1"
              />
              <text
                x={PAD.left - 10}
                y={geometry.y(value)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-subtle text-[11px] tabular-nums"
              >
                {formatPlain(value, value >= 1000 ? 0 : 2)}
              </text>
            </g>
          ))}

          {geometry.xTicks.map((index) => (
            <text
              key={index}
              x={geometry.x(index)}
              y={HEIGHT - 7}
              textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
              className="fill-subtle text-[11px]"
            >
              {tickLabel(points[index].t, range)}
            </text>
          ))}

          {/* The one dashed rule on the chart, and it earns it: this is a
              threshold (the close the range opened from), not a gridline. */}
          {baseline !== null && (
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={geometry.y(baseline)}
              y2={geometry.y(baseline)}
              stroke="var(--line-strong)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          <path d={geometry.area} fill={`url(#${gradientId})`} />
          <path
            d={geometry.line}
            fill="none"
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Endpoint marker: the one point worth labelling without a hover. */}
          {last && cursor === null && (
            <circle
              cx={geometry.x(points.length - 1)}
              cy={geometry.y(last.c)}
              r="4"
              fill={stroke}
              stroke="var(--surface)"
              strokeWidth="2"
            />
          )}

          {active && (
            <g>
              <line
                x1={geometry.x(cursor!)}
                x2={geometry.x(cursor!)}
                y1={PAD.top}
                y2={PAD.top + PLOT_HEIGHT}
                stroke="var(--line-strong)"
                strokeWidth="1"
              />
              <circle
                cx={geometry.x(cursor!)}
                cy={geometry.y(active.c)}
                r="5"
                fill={stroke}
                stroke="var(--surface)"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
      )}

      {active && geometry && (
        <div
          className="pointer-events-none absolute top-0 rounded-control bg-surface shadow-card-hover px-2.5 py-1.5"
          style={{
            left: Math.min(
              Math.max(geometry.x(cursor!) - 60, 0),
              Math.max(0, width - 132),
            ),
            width: 132,
          }}
        >
          {/* Value leads, label follows — the reader already knows the series. */}
          <p className="text-sm font-semibold tabular-nums text-ink">
            {formatPrice(active.c, currency)}
          </p>
          <p className="text-xs text-subtle">{readoutLabel(active.t, range)}</p>
        </div>
      )}
    </div>
  )
}
