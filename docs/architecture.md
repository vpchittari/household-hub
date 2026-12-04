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
src/core/*      shared logic: auth, household, and later inventory, tasks, receipts, events
   │   uses
   ▼
src/lib/supabase.ts   the one database client
   │   HTTPS
   ▼
Supabase: Postgres + row-level security, Auth, Storage, Edge Functions
```

**Rules:**

1. Modules never import from other modules. Anything two modules share goes into `core/`.
2. Screens don't call `supabase.from(...)` directly; they call hooks in `core/` (for example `useHouseholdMembers`). The one exception is code that lives in `core/`.
3. Every table has `household_id` and a row-level security policy (see below). The database, not the app, is what keeps data private.

## Folder map

| Path | What's there |
| --- | --- |
| `src/main.tsx` | Starts React |
| `src/app/App.tsx` | Routes: which URL shows which screen |
| `src/app/guards.tsx` | Sends you to login, to onboarding, or into the app |
| `src/app/Layout.tsx` | The frame around in-app screens (the bottom tab bar arrives in week 2) |
| `src/app/screens/` | Screens that aren't a module: login, onboarding, setup needed |
| `src/core/auth/` | Who is logged in; email + password login |
| `src/core/household/` | My household, members, pets |
| `src/modules/home/` | Home tab |
| `src/modules/settings/` | Settings: household name, invite code, members, pets |
| `src/ui/` | Shared building blocks: Button, TextField, Card, MemberChip, ErrorText |
| `src/lib/` | Supabase client, env settings, database types |
| `supabase/migrations/` | Database changes, one numbered SQL file each, never edited after they've run |
| `supabase/tests/` | Database tests, run in PGlite (Postgres in memory) |
| `docs/decisions/` | Why things are the way they are |

## How a screen gets its data

Using Settings → Pets as the example:

1. `PetsCard` calls `usePets(householdId)` from `core/household/hooks.ts`.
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
