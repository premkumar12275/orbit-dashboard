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

-- Profiles -----------------------------------------------------------


create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  -- Stored lower-case; the check mirrors the client-side rule so a bad value
  -- can never reach the table by any route.
  username text not null unique
    check (username ~ '^[a-z][a-z0-9_]{2,29}$'),
  name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- No insert policy: rows are created only by the trigger below, which runs as
-- definer. A user may read and edit their own row and no one else's.
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id) with check (auth.uid() = id);

-- Turns a requested username into a legal, unique one: strips illegal
-- characters, falls back to the email local-part when nothing usable was
-- given, and appends a counter if it is already taken. Signup therefore never
-- hard-fails on a username collision — the client checks availability first,
-- so the suffix path is a backstop, and the profile page can always rename.
create or replace function public.derive_username(desired text, email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(coalesce(nullif(trim(desired), ''), split_part(coalesce(email, ''), '@', 1)));
  base := regexp_replace(base, '[^a-z0-9_]', '', 'g');
  if base !~ '^[a-z]' then
    base := 'user' || base;
  end if;
  base := left(base, 24);
  while length(base) < 3 loop
    base := base || '0';
  end loop;

  candidate := base;
  while exists (select 1 from public.profiles p where p.username = candidate) loop
    n := n + 1;
    candidate := base || n::text;
  end loop;
  return candidate;
end;
$$;

-- Profile rows are created here rather than from the browser: with email
-- confirmation enabled, signUp returns no session, so a client-side insert
-- would have no auth.uid() and be refused by RLS.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, name)
  values (
    new.id,
    public.derive_username(new.raw_user_meta_data ->> 'username', new.email),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Lets the signup form check a username before submitting. Security definer
-- so it works for anonymous visitors without exposing the profiles table;
-- it returns only a boolean.
create or replace function public.username_available(candidate text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (
    select 1 from public.profiles where username = lower(trim(candidate))
  );
$$;

grant execute on function public.username_available(text) to anon, authenticated;

-- Backfill anyone who signed up before profiles existed. Looped rather than a
-- single INSERT...SELECT because derive_username has to see rows added
-- earlier in the same backfill to keep usernames unique.
do $$
declare
  u record;
begin
  for u in
    select id, email, raw_user_meta_data
    from auth.users
    where id not in (select id from public.profiles)
  loop
    insert into public.profiles (id, username, name)
    values (
      u.id,
      public.derive_username(u.raw_user_meta_data ->> 'username', u.email),
      nullif(trim(coalesce(u.raw_user_meta_data ->> 'name', '')), '')
    );
  end loop;
end;
$$;
