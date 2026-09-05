// Shared domain types. 'image' and 'note' kinds are reserved for later phases.

// One row per auth user, created by a database trigger on signup (see
// migration 005). `id` is the auth user id — profiles has no separate key.
export interface Profile {
  id: string
  username: string
  /** Optional: accounts created before profiles existed have no name yet. */
  name: string | null
  created_at: string
}

export type ItemKind = 'link' | 'youtube' | 'image' | 'note'

export interface Item {
  id: string
  user_id: string
  url: string
  title: string | null
  description: string | null
  tags: string[]
  kind: ItemKind
  domain: string | null
  created_at: string
}

// What the UI produces when saving; id/user_id/created_at are filled in
// by the hook and the database.
export type NewItem = Omit<Item, 'id' | 'user_id' | 'created_at'>

export interface TodoList {
  id: string
  user_id: string
  name: string
  created_at: string
}

export interface Todo {
  id: string
  user_id: string
  list_id: string
  text: string
  done: boolean
  created_at: string
}

export interface Reminder {
  id: string
  user_id: string
  text: string
  due_at: string
  done: boolean
  created_at: string
}

// Named CalendarEvent (not Event) to avoid clashing with the DOM Event type.
export interface CalendarEvent {
  id: string
  user_id: string
  title: string
  starts_at: string
  ends_at: string
  created_at: string
}

export interface WatchlistStock {
  id: string
  user_id: string
  symbol: string
  name: string | null
  created_at: string
}

// Live data from the fetch-quotes Edge Function (not stored in the DB).
export interface StockQuote {
  symbol: string
  price: number
  previousClose: number | null
  currency: string | null
  name: string | null
}

export interface StockSearchResult {
  symbol: string
  name: string
  exchange: string
}

// Chart ranges offered by the detail panel; the Edge Function maps each to a
// Yahoo interval, so this list and `RANGE_INTERVALS` there must stay in step.
export type StockRange = '1d' | '5d' | '1mo' | '6mo' | 'ytd' | '1y' | '5y' | 'max'

export interface StockHistoryPoint {
  /** Epoch milliseconds. */
  t: number
  /** Close for the bar. */
  c: number
}

// Today's figures — deliberately independent of the selected chart range, so
// switching from 1D to 5Y never changes what "Open" or "Volume" mean.
export interface StockDayStats {
  previousClose: number | null
  open: number | null
  dayHigh: number | null
  dayLow: number | null
  volume: number | null
  fiftyTwoWeekHigh: number | null
  fiftyTwoWeekLow: number | null
}

export interface StockHistory {
  symbol: string
  range: StockRange
  interval: string
  points: StockHistoryPoint[]
  currency: string | null
  name: string | null
  /** Close immediately before the range began — the chart's reference line. */
  baseline: number | null
  /** Average daily volume over the last three months — Yahoo's own window. */
  avgVolume: number | null
  stats: StockDayStats
}

// From the fetch-news Edge Function (Google News RSS; never stored).
export interface NewsArticle {
  title: string
  link: string
  source: string
  publishedAt: string
  // All three are best-effort and feed-dependent — Google News supplies only
  // `sourceUrl`, BBC supplies all three. Every consumer must render sensibly
  // when they are absent.
  sourceUrl?: string
  imageUrl?: string
  summary?: string
}

export type NewsCategory =
  | 'top'
  | 'world'
  | 'business'
  | 'technology'
  | 'science'
  | 'sports'
  | 'health'
