-- =============================================================================
-- Icons and pictures
-- =============================================================================
-- tasks.icon     an emoji for each chore, e.g. '🛏️'. Null = the app picks one
--                from the chore's name.
-- members.avatar an emoji picture for each person, e.g. '🦊'. Null = initial.
-- pets.avatar    a drawn cat-face pattern ('tortie', 'calico', …) or an emoji.
--
-- No new permissions are needed: these tables already allow updates by
-- members of the household.
-- =============================================================================

alter table public.tasks   add column icon   text check (length(icon) <= 16);
alter table public.members add column avatar text check (length(avatar) <= 16);
alter table public.pets    add column avatar text check (length(avatar) <= 16);

-- The task_status view lists t.* columns as they were when it was created,
-- so drop and recreate it to include the new icon column.
drop view public.task_status;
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
