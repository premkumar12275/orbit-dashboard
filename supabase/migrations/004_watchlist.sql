-- Stock watchlist — run this in the Supabase SQL editor.
-- Fresh installs get this from schema.sql.

create table if not exists public.watchlist_stocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  name text,
  created_at timestamptz not null default now(),
  unique (user_id, symbol)
);

create index if not exists watchlist_user_created_idx
  on public.watchlist_stocks (user_id, created_at);

alter table public.watchlist_stocks enable row level security;

create policy "Users can view own watchlist"
  on public.watchlist_stocks for select using (auth.uid() = user_id);
create policy "Users can insert own watchlist"
  on public.watchlist_stocks for insert with check (auth.uid() = user_id);
create policy "Users can delete own watchlist"
  on public.watchlist_stocks for delete using (auth.uid() = user_id);
