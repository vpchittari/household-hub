-- =============================================================================
-- Packages, returns, links on notes, and bugs & ideas (week 6)
--
-- notes:
--   * two new kinds: 'package' (something being delivered; its banner shows
--     on the delivery day) and 'return' (something to send back by a date).
--   * url:   a link for the note: a tracking page, a product, anything.
--            Only http:// and https:// links are allowed.
--   * place: where: the drop-off for a return ("Whole Foods"), or the store
--            or carrier a package comes from ("Amazon", "UPS").
--
-- feedback: bugs and ideas for the app, written in Settings. Both of you can
-- see them, tick them off when fixed, and copy the open ones to hand over.
--
-- Safe to run more than once.
-- =============================================================================

alter table public.notes drop constraint if exists notes_kind_check;
alter table public.notes add constraint notes_kind_check
  check (kind in ('buy', 'todo', 'reminder', 'gift', 'money', 'packing', 'package', 'return', 'thought'));

alter table public.notes
  add column if not exists url text check (length(url) <= 2000 and url ~ '^https?://[^[:space:]]+$');
alter table public.notes
  add column if not exists place text check (length(place) <= 60);


-- -----------------------------------------------------------------------------
-- Bugs and ideas for the app
-- -----------------------------------------------------------------------------
create table if not exists public.feedback (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind         text not null default 'idea' check (kind in ('bug', 'idea')),
  text         text not null check (length(trim(text)) between 1 and 2000),
  -- Where in the app and which version, for bugs ("Notes · 0.6.0").
  context      text check (length(context) <= 200),
  done_at      timestamptz,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid()
);

create index if not exists feedback_household_idx on public.feedback (household_id, created_at desc);

alter table public.feedback enable row level security;

drop policy if exists "members manage feedback" on public.feedback;
create policy "members manage feedback"
  on public.feedback for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

grant select, insert, update, delete on public.feedback to authenticated;
