-- User profiles — run this in the Supabase SQL editor.
-- Fresh installs get this from schema.sql.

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
