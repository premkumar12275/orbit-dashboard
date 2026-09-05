# Personal Dashboard — Claude Code Context

## Project
Personal "second brain" dashboard inspired by mymind.com — save links, photos,
notes; later a to-do section, calendar, reminders, and AI/ML features.
Stack: Vite + React 18 + TypeScript (strict), Supabase (PostgreSQL + Auth +
Storage), Tailwind CSS v4.

## Phases
- Phase 1 (current): paste & save any link (optional name/description/tags),
  user accounts via Supabase Auth
- Phase 2: photo uploads (Supabase Storage), notes
- Later: to-do, calendar, reminders, AI (auto-tagging, semantic search via
  pgvector, insights) through Supabase Edge Functions → Anthropic API

## Architecture Decisions
- All Supabase interaction goes through `src/services/storageService.ts` only;
  the client itself is created in `src/services/supabaseClient.ts`
- Auth state managed via `src/hooks/useAuth.ts`; item state via
  `src/hooks/useItems.ts`
- Profiles: `profiles` table keyed by the auth user id (`username` unique
  and lower-case, `name` nullable). Rows are created by the
  `handle_new_user` trigger on `auth.users`, **not** from the browser —
  with email confirmation on, `signUp` returns no session, so a
  client-side insert would have no `auth.uid()` and be refused by RLS.
  `signUp` therefore passes name/username through `options.data` (user
  metadata) and the trigger reads them out. `derive_username` sanitises the
  requested handle and appends a counter if taken, so signup never
  hard-fails on a collision; the form calls the `username_available`
  RPC (security definer, granted to `anon`) first, so that path is a
  backstop. `useProfile` is composed in `Dashboard` and its state passed to
  both `Header` and `ProfilePage`, so a rename updates the header
  immediately. `profile` can be null — accounts predating migration 005
  fall back to the email local-part via `displayName`
- All URL parsing/classification (YouTube detection, favicons, domain
  extraction, tag parsing) lives in `src/utils/links.ts` — components never
  parse URLs themselves
- Shared domain types (`Item`, `NewItem`, `ItemKind`, `TodoList`, `Todo`,
  `Reminder`) live in `src/types.ts`
- To-dos: `todo_lists` + `todos` tables (items cascade-delete with their
  list), `useTodos` hook, `TodoPanel` component. Reminders: `reminders`
  table (`due_at timestamptz`, overdue = `!done && due_at <= now`),
  `useReminders` hook, `RemindersPanel`. Both render in the right-hand
  aside on desktop (above the grid on mobile)
- Five tabs via header nav: Home ('#/', daily digest — greeting, overdue +
  upcoming reminders with check-off, today's/next events, open to-dos,
  latest saves, headlines, indices strip; composes the same hooks as the
  other tabs), Planner ('#/planner', the three panels in a grid), Finance
  ('#/finance'), Links ('#/links', SaveBar + grouped grid), News
  ('#/news'). Page components: `HomePage`, `PlannerPage`, `LinksPage`,
  `NewsPage` in `src/components/`, `FinancePage` in
  `src/components/finance/`. A sixth page, Profile ('#/profile',
  `ProfilePage`), is deliberately absent from `NAV` — it is reached from
  the identity button at the right of the header. The indices strip + `INDICES` list live in
  `src/components/finance/IndicesStrip.tsx` (shared by Finance and Home)
- News: RSS via the `fetch-news` Edge Function (categories in `TOPICS`
  there; UI chips in `CATEGORIES` in NewsPage). Google News is preferred
  but 503-blocks cloud IPs, so the function fetches Google (3 s timeout)
  and BBC in parallel and serves whichever succeeded, with a 5-min
  in-memory cache per warm instance. `useNews(category)` adds
  stale-while-revalidate caching in localStorage (`news-cache-<category>`,
  5-min freshness): cached articles paint instantly, refresh happens in the
  background. Articles are never stored in the DB. Beyond title/link/source,
  `NewsArticle` carries three optional, feed-dependent fields: `sourceUrl`
  (publisher homepage, from the `url` attribute on `<source>`; BBC has no
  `<source>` tag so the function supplies it), `imageUrl` (from
  `media:thumbnail`) and `summary` (from `<description>`, but only when it
  contains no markup — Google News puts a list of related links there, not
  prose). Google supplies only `sourceUrl`; BBC supplies all three, so every
  consumer must render correctly with all of them absent. `NewsPage` runs
  the first headline as a lead (display face, plus summary and image when
  present) and shows publisher favicons only when the visible list mixes
  publishers — one masthead repeated down every row is noise. `relativeTime` is
  exported from NewsPage and reused by the Home digest
- Events: `events` table (`starts_at`/`ends_at timestamptz`, check
  `ends_at > starts_at`; duration is derived, never stored), `useEvents`
  hook, `EventsPanel` (day-grouped: Today/Tomorrow/date, "now" badge while
  ongoing). Type is `CalendarEvent` to avoid clashing with DOM `Event`
- The shared multi-word search predicate is `matchesWords` in
  `src/utils/search.ts` — global search must cover links, to-dos,
  reminders, and events alike
- Pages: hash-based navigation via `usePage` in `src/hooks/usePage.ts` —
  no router dependency; add new pages to its `Page` type + `HASH_TO_PAGE`
  map and to the `NAV` array in `Header.tsx`
- Finance: `watchlist_stocks` table (unique user_id+symbol; duplicate adds
  are silently OK'd via error code 23505), `useWatchlist` + `useQuotes`
  hooks (quotes poll every 60 s), `FinancePage` under
  `src/components/finance/`. Live prices/search go through the
  `fetch-quotes` Edge Function (Yahoo Finance server-side; no key). Quotes
  are never stored in the DB. The world-indices glance strip (`INDICES` in
  FinancePage — Yahoo symbols like `^DJI`, `OSEBX.OL`) shares the same
  quotes request as the watchlist
- Stock detail: clicking a watchlist row expands `StockDetail` beneath it
  (one open at a time), with range chips, a `PriceChart`, and a stats grid.
  History comes from the `history` action on `fetch-quotes`, which fires
  three Yahoo requests in parallel because that endpoint reports
  `chartPreviousClose` and the opening bar *relative to the requested
  range* — on a 1y chart they are a year old. So: the range series drives
  the plot; a `1d/5m` series supplies the today-stats (previous close,
  open, day range, volume) that must not change when the range does; and a
  `3mo/1d` series supplies average daily volume, since Yahoo's own figure
  lives behind the crumb-authenticated `quoteSummary` endpoint (401
  without one) and averaging the range's own bars would give a per-5-minute
  number on 1D and a per-week number on 5Y. `RANGE_INTERVALS` there and
  `StockRange` in `types.ts` must stay in step
- `PriceChart` is hand-rolled SVG — no charting dependency. It measures
  itself with a `ResizeObserver` and draws in real pixels (not a scaled
  viewBox) so strokes stay exactly 2px at any width. Bars are spaced by
  index, not clock time, so weekends and overnight gaps don't tear holes in
  the line; the y-domain never pads below zero (an "All" range starting in
  cents would otherwise put a negative price on the axis). Line colour is
  polarity (`pos`/`neg`) against the range baseline, never identity — and
  the same sign is stated in text above the chart, so colour is never the
  only encoding. Gridlines are solid hairlines; the one dashed rule is the
  baseline, which is a genuine threshold. Crosshair and tooltip are part of
  the deliverable, reachable by arrow keys as well as pointer, and
  switching range dims the previous series rather than flashing a skeleton
- Grid sections (YouTube / per-domain / Other) are computed by `groupItems`
  in `src/utils/groups.ts`; search-match highlighting uses
  `src/components/Highlight.tsx`
- External link metadata auto-fill lives in `src/services/metadataService.ts`:
  YouTube via oEmbed (client-side, no key), all other sites via the
  `fetch-metadata` Edge Function in `supabase/functions/fetch-metadata/`
  (browser CORS blocks reading arbitrary pages client-side). Always
  best-effort: user-typed values win, and failures never block saving
- Items have a `kind` field: 'link' | 'youtube' ('image' and 'note' reserved
  for later phases)
- Environment variables loaded from `.env` — never hardcode keys

## Database Schema
See `supabase/schema.sql`. Single `items` table with row-level security so
each user only sees their own items.

## Coding Conventions
- TypeScript everywhere (`.ts`/`.tsx`, strict mode); no plain `.js`/`.jsx`
- `npm run build` runs `tsc` first — code must type-check to build
- Functional components only, no class components
- Custom hooks for all data fetching
- storageService functions are all async and return { data, error }
- Tailwind for all styling — no inline styles, no CSS modules
- Colour comes only from the semantic theme tokens defined in
  `src/index.css` — `canvas` (page), `surface` (cards), `raised` (hover
  fills), `line`/`line-soft`/`line-strong` (borders),
  `ink`/`ink-soft`/`muted`/`subtle`/`faint` (text),
  `accent`/`accent-strong` (hover)/`accent-light`/`accent-soft`, and
  `pos`/`neg`/`warn-soft` for market up-down, overdue and warnings. Never
  write a raw palette class (`bg-white`, `text-stone-400`, `bg-indigo-600`)
  in a component — it will not follow the theme. Raw values live on
  `:root` and `[data-theme='dark']`; `@theme inline` maps them to
  utilities *by reference*, which is what makes the runtime switch work,
  so a new theme is one block in `index.css` and nothing else. Text on a
  filled `bg-accent` uses `text-on-accent`, never `text-white` — the
  dark-mode accent is a light rose that needs dark ink
- Typography follows the "Editorial" direction: `font-display`
  (Newsreader, loaded in `index.html`) for anything that *names* something —
  the greeting, card titles, the wordmark — and `font-sans` (Public Sans)
  for everything read. Hierarchy comes from the gap between `text-display`
  (38px, weight 400) and the body scale, so never set a display heading
  bold. `--text-sm` and `--text-xs` are redefined in `index.css` to 15px
  and 12.5px, which is why components can keep using `text-sm` unchanged
- Two radii only: `rounded-card` (4px) for cards and panels,
  `rounded-control` (3px) for inputs and buttons, plus `rounded-full` for
  pills, tags and avatars. Never use Tailwind's numeric radii
  (`rounded-lg`, `rounded-2xl`) — they were removed deliberately
- Cards carry elevation *or* a border, never both. Use
  `bg-surface rounded-card shadow-card` with no border; controls (inputs,
  chips) are the only things that keep `border border-line`. In dark mode
  the shadow is nearly invisible by design — separation comes from
  `surface` being lighter than `canvas`
- Theme is `light`/`dark` on `data-theme` on `<html>`, owned by
  `src/hooks/useTheme.ts` (persisted in localStorage, defaults to the OS
  preference) with a toggle in `Header`. The inline script in `index.html`
  applies the same resolution before first paint to avoid a flash — keep
  the two in sync
- User-supplied text (link titles/URLs, to-do and reminder text, headlines)
  must never widen the layout: give the flex child holding it `min-w-0`
  and the text `break-words`, and clamp where a fixed height matters
  (`line-clamp-2` on card titles, `line-clamp-3` on descriptions,
  `truncate` on tags/domains). A zero-specificity `:where()` rule in
  `index.css` sets `overflow-wrap: anywhere` as a backstop. Verify changes
  at 320px: `document.documentElement.scrollWidth` must equal
  `clientWidth`
- lucide-react for all icons. Global stroke-width is 1.75 via the `.lucide`
  rule in `index.css` (lighter than Lucide's default 2); icons needing
  emphasis (e.g. the active nav tab) override with an inline
  `style={{ strokeWidth }}`, which beats the CSS rule

## Deployment Target
Vercel. Environment variables set in Vercel dashboard.
