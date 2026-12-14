-- =============================================================================
-- Meal planning (week 10): a meal library, the week's plan, and food spending.
--
-- meals          the household's meals. Only the name is needed; a recipe
--                (ingredients, cook time, effort, notes) is optional, so
--                "Cereal" and "Chicken curry" both fit. `makes` > 1 is a
--                meal-prep recipe whose leftovers fill later meals.
-- meal_slots     one row per day and meal (breakfast, lunch, dinner, snacks):
--                what's on (items), who cooked, and for delivery or eating
--                out, where and how much.
-- grocery_trips  a shopping trip's receipt total and store (both optional,
--                at least one given). With delivery and eating out costs,
--                this is the food spending on Home.
--
-- Shared by the household; nobody else can see it. Safe to run more than once.
-- =============================================================================

create table if not exists public.meals (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (length(btrim(name)) between 1 and 80),
  icon         text check (icon is null or length(icon) <= 16),
  cook_minutes int check (cook_minutes between 1 and 1440),
  effort       int check (effort between 1 and 10),
  -- One ingredient per line, e.g. "2 lb chicken thighs".
  ingredients  text not null default '' check (length(ingredients) <= 4000),
  notes        text not null default '' check (length(notes) <= 4000),
  makes        int not null default 1 check (makes between 1 and 14),
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid()
);
create unique index if not exists meals_name_once on public.meals (household_id, lower(btrim(name)));

create table if not exists public.meal_slots (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  day          date not null,
  slot         text not null check (slot in ('breakfast', 'lunch', 'dinner', 'snacks')),
  -- meal: items from the library. own: everyone fends for themselves.
  kind         text not null default 'meal' check (kind in ('meal', 'delivery', 'out', 'leftovers', 'own', 'skipped')),
  -- [{ "meal_id": uuid|null, "name": text, "icon": text|null, "for": member id|null (null = everyone), "prep": bool }]
  items        jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 12),
  cooked_by    uuid[] not null default '{}' check (cardinality(cooked_by) <= 8),
  place        text check (place is null or length(place) <= 80),
  cost         numeric(8, 2) check (cost is null or (cost >= 0 and cost < 100000)),
  paid_by      uuid references public.members (id) on delete set null,
  split        boolean not null default false,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null default auth.uid(),
  constraint meal_slots_cost_for_orders check (cost is null or kind in ('delivery', 'out')),
  constraint meal_slots_once unique (household_id, day, slot)
);

create table if not exists public.grocery_trips (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  shopped_on   date not null default current_date,
  total        numeric(8, 2) check (total is null or (total >= 0 and total < 100000)),
  store        text check (store is null or length(store) <= 80),
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  constraint grocery_trips_something check (total is not null or nullif(btrim(store), '') is not null)
);

create index if not exists meal_slots_household_idx on public.meal_slots (household_id, day desc);
create index if not exists grocery_trips_household_idx on public.grocery_trips (household_id, shopped_on desc);

alter table public.meals enable row level security;
alter table public.meal_slots enable row level security;
alter table public.grocery_trips enable row level security;

drop policy if exists "members manage meals" on public.meals;
create policy "members manage meals"
  on public.meals for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

drop policy if exists "members manage meal slots" on public.meal_slots;
create policy "members manage meal slots"
  on public.meal_slots for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

drop policy if exists "members manage grocery trips" on public.grocery_trips;
create policy "members manage grocery trips"
  on public.grocery_trips for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

grant select, insert, update, delete on public.meals to authenticated;
grant select, insert, update, delete on public.meal_slots to authenticated;
grant select, insert, update, delete on public.grocery_trips to authenticated;
