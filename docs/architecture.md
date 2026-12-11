# Architecture

The full plan, roadmap and module specs live in the **Household Hub: Plan & Roadmap** doc. This file is the code-level map.

## The big picture

```
iPhone (web app on the Home Screen)
   │
   ▼
src/modules/*   one folder per tab: what you see
   │   uses
   ▼
src/core/*      shared logic: auth, household, tasks; later inventory, receipts
   │   uses
   ▼
src/lib/supabase.ts   the one database client
   │   HTTPS
   ▼
Supabase: Postgres + row-level security, Auth, Storage, Edge Functions
```

**Rules:**

1. Modules never import from other modules. Anything two modules share goes into `core/`. (Home is the one exception: it reads the registry to show every module's Home card.)
2. Screens don't call `supabase.from(...)` directly; they call hooks in `core/` (for example `useHouseholdMembers`). The one exception is code that lives in `core/`.
3. Every table has `household_id` and a row-level security policy (see below). The database, not the app, is what keeps data private.

## Folder map

| Path | What's there |
| --- | --- |
| `src/main.tsx` | Starts React |
| `src/app/App.tsx` | Routes: login, onboarding, then one route per module |
| `src/app/modules.ts` | **The module registry**: the list of tabs, in order |
| `src/app/moduleTypes.ts` | What a module declares: label, path, icon, screen, optional Home card and Home banner |
| `src/app/guards.tsx` | Sends you to login, to onboarding, or into the app |
| `src/app/Layout.tsx` | The frame around in-app screens, with the bottom tab bar |
| `src/app/screens/` | Screens that aren't a module: login, onboarding, setup needed |
| `src/core/auth/` | Who is logged in; email + password login |
| `src/core/household/` | My household, members, pets |
| `src/core/tasks/` | Repeating tasks: due dates, priority, data hooks |
| `src/core/kitchen/` | Kitchen inventory: foods and shelf lives, freshness, restocking, photos, data hooks |
| `src/core/notes/` | Notes: kinds, dates in plain words, the sorting rules, links and tracking numbers, checking Gemini's answer, data hooks |
| `src/core/cats/` | Cat care: colours by status, medicine doses and history, supplies, the starter routine, data hooks |
| `src/core/feedback/` | Bugs & ideas: data hooks, the phone and version for bug reports, the copyable list |
| `src/modules/home/` | Home tab: greeting, each module's Home banners, then its Home card |
| `src/modules/cats/` | Cats tab: medicine, care tiles, supplies, set-up, manage, Home banners |
| `src/modules/notes/` | Notes tab, Quick note, reminder and delivery banners, shopping list |
| `src/modules/chores/` | Chores tab |
| `src/modules/kitchen/` | Kitchen tab: places, Just shopped, items with photos |
| `src/modules/settings/` | Settings: your picture, cats and their coats, Gemini sorting for notes, bugs & ideas, household name, invite code, members |
| `src/ui/` | Shared building blocks: Button, TextField, Card, MemberChip, ErrorText, Toast, Avatars (people and cats), CatFace (drawn cat faces), EmojiPicker, PhotoPicker |
| `src/lib/` | Supabase client, env settings, database types, word search, photo shrinking and signed links, the app version |
| `supabase/migrations/` | Database changes, one numbered SQL file each, never edited after they've run |
| `supabase/functions/` | Edge functions (server code). `sort-note` asks Gemini to sort a note; it holds the Gemini key |
| `supabase/tests/` | Database tests, run in PGlite (Postgres in memory) |
| `docs/decisions/` | Why things are the way they are |

## Adding a tab

1. Create `src/modules/<id>/` with `index.tsx` (the screen, with its own `<Routes>` if it has sub-pages), `README.md`, and `module.ts`:

   ```ts
   import { lazy } from 'react'
   import { Cat } from 'lucide-react'            // any icon from https://lucide.dev/icons
   import type { AppModule } from '../../app/moduleTypes'

   const cats: AppModule = {
     id: 'cats',
     label: 'Cats',
     path: '/cats',
     icon: Cat,
     Screen: lazy(() => import('./index')),
     HomeCard: lazy(() => import('./HomeCard')), // optional
     HomeBanner: lazy(() => import('./HomeBanners')), // optional: shown above the cards
     enabled: true,
   }
   export default cats
   ```

2. Add it to the list in `src/app/modules.ts`. The tab bar, routes and Home card all follow from that.

Each module loads only when it's first opened, so adding tabs doesn't slow down startup.

## How a screen gets its data

Using Settings → Cats as the example:

1. `CatsCard` calls `usePets(householdId)` from `core/household/hooks.ts`.
2. `usePets` is a TanStack Query hook. It runs `supabase.from('pets').select('*')…` and caches the result under the key `['pets', householdId]`.
3. Supabase receives the request together with the user's login token. Postgres row-level security only returns pets whose `household_id` is in `my_household_ids()`.
4. Adding a pet calls `useAddPet`, which inserts the row and then *invalidates* `['pets', householdId]`. TanStack Query refetches and the list updates.

## Row-level security pattern

Copy this for every new household table:

```sql
create table public.things (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  -- ...columns...
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid()
);
create index things_household_id_idx on public.things (household_id);

alter table public.things enable row level security;
grant select, insert, update, delete on public.things to authenticated;

create policy "members manage things"
  on public.things for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));
```

Then add a test in `supabase/tests/` showing that another household can't see or write the rows.

Both layers are needed. `grant` lets logged-in users touch the table at all; newer Supabase projects don't grant this automatically, and without it every request fails with "permission denied". The policy then limits *which rows* they can touch.

## Adding a table: checklist

1. New file `supabase/migrations/<yyyymmddhhmmss>_<what>.sql` using the pattern above.
2. A test in `supabase/tests/`, then run `npm test`.
3. Run the SQL in the Supabase SQL Editor (see `docs/setup.md`, step 2).
4. Update `src/lib/database.types.ts` (regenerate, or add the table by hand).
5. Add hooks in the relevant `src/core/` folder.
