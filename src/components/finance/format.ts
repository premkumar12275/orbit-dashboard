// Shared number formatting for the Finance surfaces. Locale matches the rest
// of the app (nb-NO), so thousands are spaced and decimals use a comma.

export function formatPrice(price: number, currency: string | null): string {
  if (!currency) return formatPlain(price)
  try {
    return new Intl.NumberFormat('nb-NO', { style: 'currency', currency }).format(price)
  } catch {
    // Indices report pseudo-currencies Intl rejects (e.g. "USD" is fine but
    // some symbols carry none at all) — fall back to a bare number.
    return `${formatPlain(price)} ${currency}`
  }
}

export function formatPlain(value: number, digits = 2): string {
  return new Intl.NumberFormat('nb-NO', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

// Volumes run to the billions; axis and stat cells get a compact form.
export function formatCompact(value: number): string {
  return new Intl.NumberFormat('nb-NO', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

export function formatSignedPct(pct: number): string {
  // Decades-long ranges produce percentages in the tens of thousands, where
  // two decimals are noise.
  const digits = Math.abs(pct) >= 1000 ? 0 : 2
  return `${pct > 0 ? '+' : ''}${formatPlain(pct, digits)} %`
}
