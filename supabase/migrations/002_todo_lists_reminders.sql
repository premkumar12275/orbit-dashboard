-- To-do lists + reminders — run this in the Supabase SQL editor.
-- (Fresh installs get this from schema.sql; this file is the incremental
-- migration for projects that already ran the phase-1 schema.)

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
