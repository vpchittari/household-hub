-- =============================================================================
-- Calendar (week 14): events you add, yearly dates, and office days.
--
-- The calendar also shows what other tabs already know the dates of (chores
-- and cat care due, dinners, note reminders, packages and returns, cards and
-- bills due). Those aren't copied here; only what's new is stored:
--
-- calendar_events  an event: a day, a time or all day, who it's for (empty =
--                  everyone), and whether it repeats. Birthdays and
--                  anniversaries are yearly events with `kind` set, and an
--                  optional `year` (born, married) to say "turns 60".
--                  `uid` is an invite's own id, so adding the same invite
--                  file twice updates it instead of adding it again.
-- office_days      who's in the office on a day, and how they're getting
--                  there (drive or train), or home. Changes at the last
--                  minute are fine: it's one row per person per day.
-- office_usual     each person's usual week, used for days they haven't set.
--
-- Everyone in the household sees all of it; only you change your office days.
-- Safe to run more than once.
-- =============================================================================

create table if not exists public.calendar_events (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 120),
  emoji        text check (emoji is null or char_length(emoji) <= 16),
  kind         text not null default 'event' check (kind in ('event', 'birthday', 'anniversary', 'yearly')),
  starts_on    date not null,
  -- null = all day
  start_time   time,
  minutes      int check (minutes is null or minutes between 5 and 1440),
  -- member ids it's for; empty = everyone
  who          uuid[] not null default '{}' check (cardinality(who) <= 8),
  repeat       text not null default 'none' check (repeat in ('none', 'weekly', 'monthly', 'yearly')),
  -- the last day a repeating event happens (null = keeps going)
  repeat_until date,
  -- birthdays and anniversaries: the year it started, to count years
  year         int check (year is null or year between 1900 and 2200),
  remind       text not null default 'day' check (remind in ('none', 'day', 'day_before')),
  place        text check (place is null or char_length(place) <= 200),
  note         text check (note is null or char_length(note) <= 2000),
  uid          text check (uid is null or char_length(uid) <= 300),
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid()
);
create index if not exists calendar_events_household_day on public.calendar_events (household_id, starts_on);
create unique index if not exists calendar_events_uid_once on public.calendar_events (household_id, uid) where uid is not null;

create table if not exists public.office_days (
  household_id uuid not null references public.households (id) on delete cascade,
  member_id    uuid not null references public.members (id) on delete cascade,
  day          date not null,
  mode         text not null check (mode in ('home', 'drive', 'train')),
  updated_at   timestamptz not null default now(),
  primary key (member_id, day)
);
create index if not exists office_days_household_day on public.office_days (household_id, day);

create table if not exists public.office_usual (
  household_id uuid not null references public.households (id) on delete cascade,
  member_id    uuid not null references public.members (id) on delete cascade,
  -- 1 = Monday … 7 = Sunday
  weekday      int not null check (weekday between 1 and 7),
  mode         text not null check (mode in ('home', 'drive', 'train')),
  primary key (member_id, weekday)
);

alter table public.calendar_events enable row level security;
alter table public.office_days enable row level security;
alter table public.office_usual enable row level security;

drop policy if exists "members manage calendar events" on public.calendar_events;
create policy "members manage calendar events"
  on public.calendar_events for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

-- Office days: the household sees them; each person sets only their own.
do $$
declare t text;
begin
  foreach t in array array['office_days', 'office_usual'] loop
    execute format('drop policy if exists "members see %s" on public.%I', t, t);
    execute format('create policy "members see %s" on public.%I for select to authenticated using (household_id in (select public.my_household_ids()))', t, t);
    execute format('drop policy if exists "members set their own %s" on public.%I', t, t);
    execute format(
      'create policy "members set their own %s" on public.%I for all to authenticated
         using (member_id in (select m.id from public.members m where m.auth_user_id = auth.uid()))
         with check (member_id in (select m.id from public.members m where m.auth_user_id = auth.uid() and m.household_id = %I.household_id))',
      t, t, t);
  end loop;
end $$;

grant select, insert, update, delete on public.calendar_events to authenticated;
grant select, insert, update, delete on public.office_days to authenticated;
grant select, insert, update, delete on public.office_usual to authenticated;
