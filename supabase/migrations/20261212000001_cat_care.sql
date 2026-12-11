-- =============================================================================
-- Cat care (week 7)
--
-- Cat care reuses the repeating tasks from week 3 (who did it, and when):
--   area 'cats': daily scooping, litter box deep cleans, fountain, plates,
--                automatic feeder, nails, teeth. These are chores too: the
--                Chores tab lists areas 'chores' and 'cats' together.
--   area 'meds': medicine doses (one daily task per dose time) and reorders
--
-- tasks.interval_max  an upper end for "every 3–4 weeks" (same unit as
--                     interval_value). Due from 3 weeks, overdue after 4.
-- tasks.care          what kind of cat care a task is, so the Cats tab can
--                     group and draw it: scoop, litter (deep clean),
--                     fountain, plates, feeder, nails, teeth, dose, reorder,
--                     other. Null for ordinary chores.
--
-- pet_supplies: litter, dry food, wet food… counted in whole boxes, bags or
-- cases. Low when you're on the last one (low_at), so it can go on the
-- shopping list in time.
--
-- Safe to run more than once.
-- =============================================================================

alter table public.tasks add column if not exists interval_max integer check (interval_max between 1 and 365);
alter table public.tasks add column if not exists care text;
alter table public.tasks drop constraint if exists tasks_care_check;
alter table public.tasks add constraint tasks_care_check
  check (care in ('scoop', 'litter', 'fountain', 'plates', 'feeder', 'nails', 'teeth', 'dose', 'reorder', 'other'));

alter table public.tasks drop constraint if exists tasks_interval_range_check;
alter table public.tasks add constraint tasks_interval_range_check
  check (interval_max is null or interval_max >= interval_value);

-- The view lists the task columns as they were when it was made, so rebuild
-- it to include the new ones.
drop view if exists public.task_status;
create view public.task_status
with (security_invoker = true)
as
select
  t.*,
  last.done_at   as last_done_at,
  last.member_id as last_done_by
from public.tasks t
left join lateral (
  select c.done_at, c.member_id
  from public.task_completions c
  where c.task_id = t.id
  order by c.done_at desc
  limit 1
) last on true;

grant select on public.task_status to authenticated;


-- -----------------------------------------------------------------------------
-- Supplies: litter, food…
-- -----------------------------------------------------------------------------
create table if not exists public.pet_supplies (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 40),
  icon         text check (length(icon) <= 16),
  -- What one of them is: 'box', 'bag', 'case'…
  unit         text not null default 'bag' check (length(trim(unit)) between 1 and 20),
  -- e.g. "12 cans" for a case of wet food.
  unit_note    text check (length(unit_note) <= 40),
  -- How many you have, counting the one in use.
  count        integer not null default 0 check (count between 0 and 999),
  -- Low (time to buy) at this many or fewer. 1 = "on the last one".
  low_at       integer not null default 1 check (low_at between 0 and 99),
  -- How long one lasts, roughly, for "about 2 months left".
  lasts_days   integer check (lasts_days between 1 and 365),
  -- When the one in use was opened.
  opened_at    timestamptz,
  active       boolean not null default true,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references public.members (id) on delete set null,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid()
);

create index if not exists pet_supplies_household_idx on public.pet_supplies (household_id) where active;

drop trigger if exists pet_supplies_touch on public.pet_supplies;
create trigger pet_supplies_touch
  before update on public.pet_supplies
  for each row execute function public.touch_updated_at();

alter table public.pet_supplies enable row level security;

drop policy if exists "members manage pet supplies" on public.pet_supplies;
create policy "members manage pet supplies"
  on public.pet_supplies for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

grant select, insert, update, delete on public.pet_supplies to authenticated;
