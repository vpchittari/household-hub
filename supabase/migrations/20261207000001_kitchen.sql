-- =============================================================================
-- Kitchen inventory (week 4)
--
-- food_items: one row per thing you keep (Milk, Salmon, Cumin…), in one place
-- (fridge, freezer, pantry, spice rack, fruits & veggies, other).
--
-- * level: how much is left of the open one: full, half, low, out.
-- * count: how many packs (2 packs of chicken thighs = one row, count 2).
-- * bought_on: the OLDEST pack's purchase date; age warnings use it.
-- * keeps_days: roughly how long it keeps in that place (null = no warning).
-- * When something runs out the row stays with level 'out', photo and all,
--   so buying it again just restocks it (and it can feed the shopping list).
--
-- Safe to run more than once.
-- =============================================================================

create table if not exists public.food_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 80),
  place        text not null default 'fridge'
               check (place in ('fridge', 'freezer', 'pantry', 'spices', 'produce', 'other')),
  -- A food group such as 'fish' or 'dairy'; the app's list is in src/core/kitchen/foods.ts.
  category     text not null default 'other' check (length(category) between 1 and 24),
  icon         text check (length(icon) <= 16),
  level        text not null default 'full' check (level in ('full', 'half', 'low', 'out')),
  count        smallint not null default 1 check (count between 1 and 99),
  bought_on    date not null default current_date,
  keeps_days   integer check (keeps_days between 1 and 3650),
  -- Path in the food-photos storage bucket. Always inside this household's folder.
  photo_path   text check (length(photo_path) <= 300 and photo_path like household_id::text || '/%'),
  notes        text check (length(notes) <= 500),
  updated_at   timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid()
);

-- One "Milk" per place per household, so buying milk again restocks it.
create unique index if not exists food_items_name_place_key
  on public.food_items (household_id, lower(trim(name)), place);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists food_items_touch on public.food_items;
create trigger food_items_touch
  before update on public.food_items
  for each row execute function public.touch_updated_at();

alter table public.food_items enable row level security;

drop policy if exists "members manage food" on public.food_items;
create policy "members manage food"
  on public.food_items for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

grant select, insert, update, delete on public.food_items to authenticated;
