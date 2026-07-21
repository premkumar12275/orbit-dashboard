-- Personal Dashboard schema — run this in the Supabase SQL editor.

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null,
  title text,
  description text,
  tags text[] not null default '{}',
  -- 'link' = generic web link, 'youtube' = YouTube video.
  -- 'image' and 'note' reserved for later phases.
  kind text not null default 'link' check (kind in ('link', 'youtube', 'image', 'note')),
  domain text,
  created_at timestamptz not null default now()
);

create index if not exists items_user_created_idx
  on public.items (user_id, created_at desc);

alter table public.items enable row level security;

create policy "Users can view own items"
  on public.items for select
  using (auth.uid() = user_id);

create policy "Users can insert own items"
  on public.items for insert
  with check (auth.uid() = user_id);

create policy "Users can update own items"
  on public.items for update
  using (auth.uid() = user_id);

create policy "Users can delete own items"
  on public.items for delete
  using (auth.uid() = user_id);

-- To-do lists ----------------------------------------------------------

create table if not exists public.todo_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create index if not exists todo_lists_user_created_idx
  on public.todo_lists (user_id, created_at);

alter table public.todo_lists enable row level security;

create policy "Users can view own todo_lists"
  on public.todo_lists for select using (auth.uid() = user_id);
create policy "Users can insert own todo_lists"
  on public.todo_lists for insert with check (auth.uid() = user_id);
create policy "Users can update own todo_lists"
  on public.todo_lists for update using (auth.uid() = user_id);
create policy "Users can delete own todo_lists"
  on public.todo_lists for delete using (auth.uid() = user_id);

-- To-do items (deleting a list cascades to its items) -------------------

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  list_id uuid not null references public.todo_lists(id) on delete cascade,
  text text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists todos_list_created_idx
  on public.todos (list_id, created_at);

alter table public.todos enable row level security;

create policy "Users can view own todos"
  on public.todos for select using (auth.uid() = user_id);
create policy "Users can insert own todos"
  on public.todos for insert with check (auth.uid() = user_id);
create policy "Users can update own todos"
  on public.todos for update using (auth.uid() = user_id);
create policy "Users can delete own todos"
  on public.todos for delete using (auth.uid() = user_id);

-- Reminders --------------------------------------------------------------

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  due_at timestamptz not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists reminders_user_due_idx
  on public.reminders (user_id, due_at);

alter table public.reminders enable row level security;

create policy "Users can view own reminders"
  on public.reminders for select using (auth.uid() = user_id);
create policy "Users can insert own reminders"
  on public.reminders for insert with check (auth.uid() = user_id);
create policy "Users can update own reminders"
  on public.reminders for update using (auth.uid() = user_id);
create policy "Users can delete own reminders"
  on public.reminders for delete using (auth.uid() = user_id);

-- Events (appointments with start/end times) ------------------------------

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint events_time_order check (ends_at > starts_at)
);

create index if not exists events_user_start_idx
  on public.events (user_id, starts_at);

alter table public.events enable row level security;

create policy "Users can view own events"
  on public.events for select using (auth.uid() = user_id);
create policy "Users can insert own events"
  on public.events for insert with check (auth.uid() = user_id);
create policy "Users can update own events"
  on public.events for update using (auth.uid() = user_id);
create policy "Users can delete own events"
  on public.events for delete using (auth.uid() = user_id);

-- Stock watchlist ----------------------------------------------------------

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
