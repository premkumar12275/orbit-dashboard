# Orbit

Your personal dashboard — everything you want to keep, do, attend, watch, and
track, kept in orbit around you. Inspired by [mymind](https://mymind.com/) and
built to grow into a full journal / tracker / assistant over phases.

## Stack

- **Frontend:** Vite + React 18 + TypeScript + Tailwind CSS v4, lucide-react icons
- **Backend:** Supabase — PostgreSQL (with row-level security), Auth, Storage
- **Hosting:** Vercel

## Phase 1 features

- Create an account (email + password, Supabase Auth)
- Paste any link and save it — name, description, and tags are optional
- YouTube links get an automatic video thumbnail; other links get a favicon
- Name and description auto-fill from the link itself when left empty
  (YouTube via oEmbed; other sites via the `fetch-metadata` Edge Function)
- Masonry card grid grouped into sections (YouTube / per-site / other),
  live multi-word search with match highlighting, and tag filtering
- To-do lists: create multiple named lists, add/check/delete items per list
- Reminders with date & time — upcoming ones shown on login, overdue ones
  flagged in red until marked done
- Events (appointments) with start/end times and computed duration, grouped
  by day (Today / Tomorrow / date), with a "now" badge while ongoing
- Search covers everything: links, to-do lists and items, reminders, events
- Five tabs: Home (daily digest — overdue/upcoming reminders, today's
  events, open to-dos, latest saves, headlines, markets), Planner, Finance,
  Links, News
- News tab: Google News headlines by category (top/world/business/tech/
  science/sports/health) via the `fetch-news` Edge Function
- Finance tab: world indices at a glance plus a stock watchlist with symbol
  search and live prices/day change via Yahoo Finance (through the
  `fetch-quotes` Edge Function), auto-refreshing every minute

## Setup

1. Create a project at [supabase.com](https://supabase.com)
2. In the Supabase **SQL editor**, run the contents of `supabase/schema.sql`
   (existing projects: run the files in `supabase/migrations/` that came
   after your last setup instead — they are numbered in order)
3. Copy `.env.example` to `.env` and fill in your project URL and publishable
   key (`sb_publishable_...` — found under Project Settings → API Keys)
   (Supabase dashboard → Project Settings → API)
4. Install and run:

   ```sh
   npm install
   npm run dev
   ```

5. *(Optional but recommended)* Deploy the Edge Functions —
   `fetch-metadata` auto-fills names/descriptions for non-YouTube links,
   `fetch-quotes` powers the Finance page, and `fetch-news` powers the
   News tab:

   ```sh
   npx supabase login
   npx supabase functions deploy fetch-metadata --project-ref <your-project-ref>
   npx supabase functions deploy fetch-quotes --project-ref <your-project-ref>
   npx supabase functions deploy fetch-news --project-ref <your-project-ref>
   ```

   Alternatively, paste each `supabase/functions/<name>/index.ts` into
   Dashboard → Edge Functions → Deploy a new function (name it exactly
   `fetch-metadata` / `fetch-quotes`). Without them the app still works —
   links save without auto-filled metadata, and the watchlist shows no
   prices.

Note: by default Supabase requires email confirmation on sign-up. You can
disable this under Authentication → Providers → Email while developing.

## Roadmap

- **Phase 2:** photo uploads (Supabase Storage), notes
- **Later:** calendar view, reminder notifications, AI auto-tagging and
  semantic search (pgvector + Anthropic API via Supabase Edge Functions)
