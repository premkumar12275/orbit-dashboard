// All Supabase interaction goes through this module only.
// Every function is async and returns { data, error }.
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabaseClient'
import type {
  CalendarEvent,
  Item,
  NewItem,
  NewsArticle,
  NewsCategory,
  Profile,
  Reminder,
  StockHistory,
  StockQuote,
  StockRange,
  StockSearchResult,
  Todo,
  TodoList,
  WatchlistStock,
} from '../types'

// App.tsx gates rendering on isSupabaseConfigured, so this only throws if a
// call sneaks in before configuration — a programming error, not a user one.
function client(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

type ItemsResult = { data: Item[] | null; error: PostgrestError | null }
type ItemResult = { data: Item | null; error: PostgrestError | null }

export async function getItems(): Promise<ItemsResult> {
  const { data, error } = await client()
    .from('items')
    .select('*')
    .order('created_at', { ascending: false })
  return { data: data as Item[] | null, error }
}

export async function addItem(item: NewItem & { user_id: string }): Promise<ItemResult> {
  const { data, error } = await client()
    .from('items')
    .insert(item)
    .select()
    .single()
  return { data: data as Item | null, error }
}

export async function updateItem(id: string, changes: Partial<NewItem>): Promise<ItemResult> {
  const { data, error } = await client()
    .from('items')
    .update(changes)
    .eq('id', id)
    .select()
    .single()
  return { data: data as Item | null, error }
}

export async function deleteItem(id: string) {
  const { error } = await client().from('items').delete().eq('id', id)
  return { data: null, error }
}

// --- To-do lists ---------------------------------------------------------

export async function getTodoLists() {
  const { data, error } = await client()
    .from('todo_lists')
    .select('*')
    .order('created_at', { ascending: true })
  return { data: data as TodoList[] | null, error }
}

export async function insertTodoList(list: { name: string; user_id: string }) {
  const { data, error } = await client()
    .from('todo_lists')
    .insert(list)
    .select()
    .single()
  return { data: data as TodoList | null, error }
}

// Deleting a list cascades to its todos (FK on delete cascade).
export async function deleteTodoList(id: string) {
  const { error } = await client().from('todo_lists').delete().eq('id', id)
  return { data: null, error }
}

// --- To-do items -----------------------------------------------------------

export async function getTodos() {
  const { data, error } = await client()
    .from('todos')
    .select('*')
    .order('created_at', { ascending: true })
  return { data: data as Todo[] | null, error }
}

export async function insertTodo(todo: { text: string; list_id: string; user_id: string }) {
  const { data, error } = await client()
    .from('todos')
    .insert(todo)
    .select()
    .single()
  return { data: data as Todo | null, error }
}

export async function updateTodo(id: string, changes: Partial<Pick<Todo, 'text' | 'done'>>) {
  const { data, error } = await client()
    .from('todos')
    .update(changes)
    .eq('id', id)
    .select()
    .single()
  return { data: data as Todo | null, error }
}

export async function deleteTodo(id: string) {
  const { error } = await client().from('todos').delete().eq('id', id)
  return { data: null, error }
}

// --- Reminders ---------------------------------------------------------------

export async function getReminders() {
  const { data, error } = await client()
    .from('reminders')
    .select('*')
    .order('due_at', { ascending: true })
  return { data: data as Reminder[] | null, error }
}

export async function insertReminder(reminder: {
  text: string
  due_at: string
  user_id: string
}) {
  const { data, error } = await client()
    .from('reminders')
    .insert(reminder)
    .select()
    .single()
  return { data: data as Reminder | null, error }
}

export async function updateReminder(
  id: string,
  changes: Partial<Pick<Reminder, 'text' | 'due_at' | 'done'>>,
) {
  const { data, error } = await client()
    .from('reminders')
    .update(changes)
    .eq('id', id)
    .select()
    .single()
  return { data: data as Reminder | null, error }
}

export async function deleteReminder(id: string) {
  const { error } = await client().from('reminders').delete().eq('id', id)
  return { data: null, error }
}

// --- Events ------------------------------------------------------------------

export async function getEvents() {
  const { data, error } = await client()
    .from('events')
    .select('*')
    .order('starts_at', { ascending: true })
  return { data: data as CalendarEvent[] | null, error }
}

export async function insertEvent(event: {
  title: string
  starts_at: string
  ends_at: string
  user_id: string
}) {
  const { data, error } = await client()
    .from('events')
    .insert(event)
    .select()
    .single()
  return { data: data as CalendarEvent | null, error }
}

export async function deleteEvent(id: string) {
  const { error } = await client().from('events').delete().eq('id', id)
  return { data: null, error }
}

// --- Stock watchlist -----------------------------------------------------------

export async function getWatchlist() {
  const { data, error } = await client()
    .from('watchlist_stocks')
    .select('*')
    .order('created_at', { ascending: true })
  return { data: data as WatchlistStock[] | null, error }
}

export async function insertWatchlistStock(stock: {
  symbol: string
  name: string | null
  user_id: string
}) {
  const { data, error } = await client()
    .from('watchlist_stocks')
    .insert(stock)
    .select()
    .single()
  return { data: data as WatchlistStock | null, error }
}

export async function deleteWatchlistStock(id: string) {
  const { error } = await client().from('watchlist_stocks').delete().eq('id', id)
  return { data: null, error }
}

// Both invoke the fetch-quotes Edge Function (supabase/functions/fetch-quotes).
export async function searchStocks(query: string) {
  const { data, error } = await client().functions.invoke('fetch-quotes', {
    body: { action: 'search', query },
  })
  return { data: data as { results: StockSearchResult[] } | null, error }
}

export async function fetchStockQuotes(symbols: string[]) {
  const { data, error } = await client().functions.invoke('fetch-quotes', {
    body: { action: 'quotes', symbols },
  })
  return { data: data as { quotes: StockQuote[] } | null, error }
}

export async function fetchStockHistory(symbol: string, range: StockRange) {
  const { data, error } = await client().functions.invoke('fetch-quotes', {
    body: { action: 'history', symbol, range },
  })
  return { data: data as { history: StockHistory } | null, error }
}

// Invokes the fetch-news Edge Function (supabase/functions/fetch-news).
export async function fetchNews(category: NewsCategory) {
  const { data, error } = await client().functions.invoke('fetch-news', {
    body: { category },
  })
  return { data: data as { articles: NewsArticle[] } | null, error }
}

// Invokes the fetch-metadata Edge Function (supabase/functions/fetch-metadata).
// Returns nulls if the function isn't deployed or the page can't be read —
// metadata is always best-effort.
export async function fetchPageMetadata(url: string) {
  const { data, error } = await client().functions.invoke('fetch-metadata', {
    body: { url },
  })
  return {
    data: data as { title: string | null; description: string | null } | null,
    error,
  }
}

// Name and username ride along in user metadata; the `handle_new_user`
// trigger reads them out and writes the profiles row. They cannot be inserted
// from here — with email confirmation on there is no session yet, so RLS
// would reject a client-side insert.
export async function signUp(
  email: string,
  password: string,
  name: string,
  username: string,
) {
  const { data, error } = await client().auth.signUp({
    email,
    password,
    options: { data: { name: name.trim(), username: username.trim().toLowerCase() } },
  })
  return { data, error }
}

// Signup-time check, before the account exists. Backed by a security-definer
// function so it works unauthenticated and returns only a boolean.
export async function isUsernameAvailable(username: string) {
  const { data, error } = await client().rpc('username_available', {
    candidate: username.trim().toLowerCase(),
  })
  return { data: data as boolean | null, error }
}

export async function fetchProfile(userId: string) {
  const { data, error } = await client()
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  return { data: data as Profile | null, error }
}

export async function updateProfile(
  userId: string,
  changes: { name?: string | null; username?: string },
) {
  const patch = {
    ...changes,
    ...(changes.username ? { username: changes.username.trim().toLowerCase() } : {}),
  }
  const { data, error } = await client()
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select()
    .single()
  return { data: data as Profile | null, error }
}

export async function signIn(email: string, password: string) {
  const { data, error } = await client().auth.signInWithPassword({ email, password })
  return { data, error }
}

export async function signOut() {
  const { error } = await client().auth.signOut()
  return { data: null, error }
}
