// Shared domain types. 'image' and 'note' kinds are reserved for later phases.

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
