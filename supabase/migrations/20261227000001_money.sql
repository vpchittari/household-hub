-- =============================================================================
-- Money (week 12): the local Money app's shared rules and monthly totals.
--
-- The Money app runs on each of your Macs. Bank and card transactions stay
-- on that Mac; only two things are stored here:
--
-- money_stores   the household's store list: a store's spellings on
--                statements ("TJMAXX", "TJ MAXX", "TJ'S MAX"), its usual
--                category, whether to always ask (Venmo, Wawa), and whether
--                to watch it on the Overview. Shared, so a rule made on one
--                Mac works on the other.
-- budget_months  one family spending total per category per month, per
--                person who uploaded it. Personal spending, tags, notes and
--                the transactions themselves are never uploaded.
--                Uploading a month again replaces that person's month
--                (replace_budget_month), so nothing is counted twice.
--
-- Safe to run more than once.
-- =============================================================================

create table if not exists public.money_stores (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 60),
  aliases      text[] not null default '{}' check (cardinality(aliases) <= 50),
  -- null = no usual category (ask each time unless a transaction says)
  category     text check (category is null or char_length(category) between 1 and 40),
  ask          boolean not null default false,
  watch        boolean not null default false,
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid()
);
create unique index if not exists money_stores_name_once on public.money_stores (household_id, lower(btrim(name)));

create table if not exists public.budget_months (
  household_id uuid not null references public.households (id) on delete cascade,
  member_id    uuid not null references public.members (id) on delete cascade,
  -- the first day of the month
  month        date not null check (extract(day from month) = 1),
  category     text not null check (char_length(category) between 1 and 40),
  -- money out; refunds can make a category negative
  amount       numeric(10, 2) not null check (abs(amount) < 100000000),
  uploaded_at  timestamptz not null default now(),
  primary key (household_id, member_id, month, category)
);

alter table public.money_stores enable row level security;
alter table public.budget_months enable row level security;

drop policy if exists "members manage money stores" on public.money_stores;
create policy "members manage money stores"
  on public.money_stores for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

-- Everyone in the household sees every total; you can only change your own.
drop policy if exists "members see budget months" on public.budget_months;
create policy "members see budget months"
  on public.budget_months for select to authenticated
  using (household_id in (select public.my_household_ids()));

drop policy if exists "members change their own budget months" on public.budget_months;
create policy "members change their own budget months"
  on public.budget_months for all to authenticated
  using (member_id in (select m.id from public.members m where m.auth_user_id = auth.uid()))
  with check (
    household_id in (select public.my_household_ids())
    and member_id in (select m.id from public.members m where m.auth_user_id = auth.uid() and m.household_id = budget_months.household_id)
  );

grant select, insert, update, delete on public.money_stores to authenticated;
grant select, insert, update, delete on public.budget_months to authenticated;

-- Replace one person's totals for one month in a single step:
--   select replace_budget_month('<member id>', '2026-11-01', '{"Groceries": 642.18, "Rent": 1850}')
-- Runs as the caller, so the policies above decide what's allowed.
create or replace function public.replace_budget_month(p_member uuid, p_month date, p_totals jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  hh uuid;
begin
  select m.household_id into hh from public.members m where m.id = p_member and m.auth_user_id = auth.uid();
  if hh is null then
    raise exception 'not your member id' using errcode = '42501';
  end if;
  if jsonb_typeof(p_totals) <> 'object' then
    raise exception 'totals must be an object' using errcode = '22023';
  end if;
  delete from public.budget_months b where b.member_id = p_member and b.month = p_month;
  insert into public.budget_months (household_id, member_id, month, category, amount)
  select hh, p_member, p_month, t.key, (t.value)::numeric(10, 2)
  from jsonb_each_text(p_totals) t;
end;
$$;

grant execute on function public.replace_budget_month(uuid, date, jsonb) to authenticated;
