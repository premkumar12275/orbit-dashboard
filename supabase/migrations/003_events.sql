-- Events (appointments with start/end times) — run this in the Supabase
-- SQL editor. Fresh installs get this from schema.sql.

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
