-- =============================================================================
-- Chores (week 3): tasks, task_completions, events
-- =============================================================================
-- tasks             anything that repeats: chores now; cat care, upkeep and
--                   medication reorders later (the `area` column says which)
-- task_completions  who did a task, and when
-- events            append-only log of everything that happens in the app,
--                   the raw data for suggestions and stats later. Completions
--                   are logged automatically by a trigger, so the app can't
--                   forget to.
--
-- Same rules as every household table: household_id on every row,
-- row-level security, explicit grants to `authenticated`.
-- =============================================================================

-- Lets other tables point at (id, household_id) together, so a row can never
-- reference a member or task from a different household.
alter table public.members add constraint members_id_household_key unique (id, household_id);


-- -----------------------------------------------------------------------------
-- tasks
-- -----------------------------------------------------------------------------
create table public.tasks (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references public.households (id) on delete cascade,
  title          text not null check (length(trim(title)) between 1 and 80),
  area           text not null default 'chores' check (area in ('chores', 'cats', 'upkeep', 'meds')),
  -- "Every 2 weeks" = interval_value 2, interval_unit 'weeks'.
  interval_value integer not null default 1 check (interval_value between 1 and 365),
  interval_unit  text not null default 'days' check (interval_unit in ('hours', 'days', 'weeks', 'months', 'years')),
  -- One shared effort score for now (1 = trivial, 10 = exhausting).
  effort         smallint not null default 3 check (effort between 1 and 10),
  est_minutes    integer check (est_minutes between 1 and 1440),
  time_of_day    text not null default 'any' check (time_of_day in ('any', 'morning', 'evening')),
  -- Show a banner on Home when this is overdue (used from week 5).
  show_banner    boolean not null default false,
  pet_id         uuid references public.pets (id) on delete set null,
  notes          text,
  -- Archived chores keep their history but disappear from the list.
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null default auth.uid(),
  unique (id, household_id)
);

create index tasks_household_id_idx on public.tasks (household_id) where active;


-- -----------------------------------------------------------------------------
-- task_completions
-- -----------------------------------------------------------------------------
create table public.task_completions (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  task_id       uuid not null,
  member_id     uuid not null,
  done_at       timestamptz not null default now(),
  minutes       integer check (minutes between 1 and 1440),
  note          text,
  created_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  foreign key (task_id, household_id) references public.tasks (id, household_id) on delete cascade,
  foreign key (member_id, household_id) references public.members (id, household_id)
);

-- "When was this last done?" is the most common question: make it fast.
create index task_completions_task_done_idx on public.task_completions (task_id, done_at desc);


-- -----------------------------------------------------------------------------
-- events (the raw history)
-- -----------------------------------------------------------------------------
create table public.events (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  member_id     uuid references public.members (id) on delete set null,
  -- e.g. 'chore_done', 'chore_undone'; later 'bought', 'used', 'cooked', 'fed'…
  type          text not null,
  subject_type  text not null,   -- e.g. 'task'
  subject_id    uuid,
  quantity      numeric,
  occurred_at   timestamptz not null default now(),
  data          jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null default auth.uid()
);

create index events_household_occurred_idx on public.events (household_id, occurred_at desc);


-- -----------------------------------------------------------------------------
-- Log completions (and undos) to events automatically
-- -----------------------------------------------------------------------------
create function public.log_task_completion_event()
returns trigger
language plpgsql
security definer   -- writes to events even though the app can only read them
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.events (household_id, member_id, type, subject_type, subject_id, occurred_at, data)
    values (new.household_id, new.member_id, 'chore_done', 'task', new.task_id, new.done_at,
            jsonb_build_object('completion_id', new.id, 'minutes', new.minutes));
    return new;
  else
    -- Skip when the whole household is being deleted (nothing left to log to).
    if not exists (select 1 from public.households h where h.id = old.household_id) then
      return old;
    end if;
    insert into public.events (household_id, member_id, type, subject_type, subject_id, data)
    values (old.household_id, old.member_id, 'chore_undone', 'task', old.task_id,
            jsonb_build_object('completion_id', old.id, 'done_at', old.done_at));
    return old;
  end if;
end;
$$;

create trigger task_completions_log_event
  after insert or delete on public.task_completions
  for each row execute function public.log_task_completion_event();

revoke execute on function public.log_task_completion_event() from public, anon, authenticated;


-- -----------------------------------------------------------------------------
-- task_status: each task plus when it was last done and by whom
-- -----------------------------------------------------------------------------
-- security_invoker = true makes the view obey the caller's row-level security.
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


-- -----------------------------------------------------------------------------
-- Row-level security and grants
-- -----------------------------------------------------------------------------
alter table public.tasks            enable row level security;
alter table public.task_completions enable row level security;
alter table public.events           enable row level security;

create policy "members manage tasks"
  on public.tasks for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

-- Anyone in the household can log a chore for anyone (e.g. "Sam did it"),
-- and undo a mistaken entry.
create policy "members manage task completions"
  on public.task_completions for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

-- Events are written by triggers only; the app reads them.
create policy "members read events"
  on public.events for select to authenticated
  using (household_id in (select public.my_household_ids()));

grant select, insert, update         on public.tasks            to authenticated;
grant select, insert, update, delete on public.task_completions to authenticated;
grant select                         on public.events           to authenticated;
grant select                         on public.task_status      to authenticated;
