-- =============================================================================
-- Cycle tracking (week 9): periods, and what happened on a day.
--
-- cycle_periods  one row per period: when it started, when it ended (null =
--                assume the usual length), and whether the start date is an
--                estimate (estimates are shown but not used for averages).
-- cycle_days     things logged on a day: ovulation, sex, or a symptom/mood.
--
-- One cycle per household for now. Everyone in the household can see and
-- log it; nobody else can. Nothing here is ever sent to Gemini.
--
-- Safe to run more than once.
-- =============================================================================

create table if not exists public.cycle_periods (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  start_on     date not null,
  end_on       date,
  estimated    boolean not null default false,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  constraint cycle_periods_end_after_start check (end_on is null or (end_on >= start_on and end_on <= start_on + 14)),
  constraint cycle_periods_one_per_day unique (household_id, start_on)
);

create table if not exists public.cycle_days (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  day          date not null,
  kind         text not null check (kind in ('ovulation', 'sex', 'symptom')),
  -- For symptoms: a key like 'cramps' or 'mood-low', or your own words.
  symptom      text not null default '' check (length(symptom) <= 40),
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  constraint cycle_days_symptom_only_for_symptoms check ((kind = 'symptom') = (symptom <> '')),
  constraint cycle_days_once unique (household_id, day, kind, symptom)
);

create index if not exists cycle_periods_household_idx on public.cycle_periods (household_id, start_on desc);
create index if not exists cycle_days_household_idx on public.cycle_days (household_id, day desc);

alter table public.cycle_periods enable row level security;
alter table public.cycle_days enable row level security;

drop policy if exists "members manage periods" on public.cycle_periods;
create policy "members manage periods"
  on public.cycle_periods for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

drop policy if exists "members manage cycle days" on public.cycle_days;
create policy "members manage cycle days"
  on public.cycle_days for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

grant select, insert, update, delete on public.cycle_periods to authenticated;
grant select, insert, update, delete on public.cycle_days to authenticated;
