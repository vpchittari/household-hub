-- =============================================================================
-- Week 1: households, members, pets
-- =============================================================================
-- How this works, in one paragraph:
--   Every row in the app belongs to a household. A person logs in (Supabase Auth
--   gives them an auth.users row), then either STARTS a household or JOINS one
--   with an invite code. Either way they get a row in `members` that links their
--   login to the household. Row-level security (RLS) then lets them read and
--   write only rows whose household_id is one of theirs.
--
-- Children (or anyone without a login) are members with auth_user_id = null.
--
-- To apply: Supabase dashboard -> SQL Editor -> paste this file -> Run.
-- (Or with the Supabase CLI: `npx supabase db push`.) See docs/setup.md.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 1 and 80),
  timezone    text not null default 'America/New_York',
  city        text not null default 'Philadelphia',
  -- Used by the weather card (week 2). Defaults are Philadelphia City Hall.
  latitude    numeric(8, 5) not null default 39.95258,
  longitude   numeric(8, 5) not null default -75.16522,
  -- 8-character code the second person types to join. See generate_invite_code().
  invite_code text not null unique,
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null default auth.uid()
);

create table public.members (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  -- Null for members without a login (e.g. children). Unique: one login = one member.
  auth_user_id  uuid unique references auth.users (id) on delete set null,
  display_name  text not null check (length(trim(display_name)) between 1 and 40),
  -- Hex colour used for this person's chips and avatars.
  color         text not null default '#0f766e' check (color ~ '^#[0-9a-fA-F]{6}$'),
  role          text not null default 'adult' check (role in ('adult', 'child')),
  created_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null default auth.uid()
);

create index members_household_id_idx on public.members (household_id);

create table public.pets (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  name          text not null check (length(trim(name)) between 1 and 40),
  species       text not null default 'cat',
  birthday      date,
  vet           text,
  notes         text,
  created_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null default auth.uid()
);

create index pets_household_id_idx on public.pets (household_id);


-- -----------------------------------------------------------------------------
-- Helper functions
-- -----------------------------------------------------------------------------

-- Which households does the logged-in user belong to?
-- SECURITY DEFINER so it can read `members` without tripping the RLS policy on
-- `members` itself (a policy that queried its own table would loop forever).
create function public.my_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.household_id
  from public.members m
  where m.auth_user_id = auth.uid();
$$;

-- An 8-character join code like "7F3A9C21". Hex characters only, so there is
-- no O/0 or I/1 confusion. Loops in the (very unlikely) case of a collision.
create function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  candidate text;
begin
  loop
    candidate := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.households h where h.invite_code = candidate);
  end loop;
  return candidate;
end;
$$;

-- Colours handed out in join order: teal, amber, violet, rose, sky, lime.
create function public.next_member_color(p_household_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select (array['#0f766e', '#b45309', '#6d28d9', '#be123c', '#0369a1', '#4d7c0f'])[
    (select count(*) from public.members m where m.household_id = p_household_id) % 6 + 1
  ];
$$;


-- -----------------------------------------------------------------------------
-- Actions the app calls (via supabase.rpc)
-- -----------------------------------------------------------------------------
-- These run as SECURITY DEFINER because a brand-new user has no membership yet,
-- so RLS would stop them inserting into `members`. Each function checks
-- everything itself before writing.

-- Start a new household and make the caller its first member.
create function public.create_household(p_household_name text, p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_household_id uuid;
begin
  if v_user is null then
    raise exception 'You need to be logged in.';
  end if;
  if exists (select 1 from public.members m where m.auth_user_id = v_user) then
    raise exception 'You already belong to a household.';
  end if;

  insert into public.households (name, invite_code, created_by)
  values (trim(p_household_name), public.generate_invite_code(), v_user)
  returning id into v_household_id;

  insert into public.members (household_id, auth_user_id, display_name, color, created_by)
  values (v_household_id, v_user, trim(p_display_name), public.next_member_color(v_household_id), v_user);

  return v_household_id;
end;
$$;

-- Join an existing household with its invite code.
create function public.join_household(p_invite_code text, p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_household_id uuid;
begin
  if v_user is null then
    raise exception 'You need to be logged in.';
  end if;
  if exists (select 1 from public.members m where m.auth_user_id = v_user) then
    raise exception 'You already belong to a household.';
  end if;

  select h.id into v_household_id
  from public.households h
  where h.invite_code = upper(trim(p_invite_code));

  if v_household_id is null then
    raise exception 'That invite code did not match a household.';
  end if;

  insert into public.members (household_id, auth_user_id, display_name, color, created_by)
  values (v_household_id, v_user, trim(p_display_name), public.next_member_color(v_household_id), v_user);

  return v_household_id;
end;
$$;

-- Only logged-in users may call these. (Postgres grants EXECUTE to everyone by default.)
revoke execute on function public.my_household_ids() from public, anon;
revoke execute on function public.generate_invite_code() from public, anon;
revoke execute on function public.next_member_color(uuid) from public, anon;
revoke execute on function public.create_household(text, text) from public, anon;
revoke execute on function public.join_household(text, text) from public, anon;
grant execute on function public.my_household_ids() to authenticated;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;


-- -----------------------------------------------------------------------------
-- Row-level security
-- -----------------------------------------------------------------------------
-- Rule for every household table: you can see and change a row only if its
-- household is one of yours. Copy this pattern for every new table.

alter table public.households enable row level security;
alter table public.members    enable row level security;
alter table public.pets       enable row level security;

create policy "members read their household"
  on public.households for select to authenticated
  using (id in (select public.my_household_ids()));

create policy "members update their household"
  on public.households for update to authenticated
  using (id in (select public.my_household_ids()))
  with check (id in (select public.my_household_ids()));

-- (No insert/delete policies on households: creating goes through
--  create_household(); deleting is not offered in the app.)

create policy "members read household members"
  on public.members for select to authenticated
  using (household_id in (select public.my_household_ids()));

-- Lets an adult add a child (a member without a login) or edit names/colours.
create policy "members add household members"
  on public.members for insert to authenticated
  with check (household_id in (select public.my_household_ids()) and auth_user_id is null);

create policy "members update household members"
  on public.members for update to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

create policy "members manage pets"
  on public.pets for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));
