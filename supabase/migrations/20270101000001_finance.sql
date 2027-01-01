-- =============================================================================
-- Finance (week 13): joint checking, cards, the budget and savings jars.
--
-- finance_checking  the joint checking balance you last set, and when. The
--                   app estimates today's balance from it: plus pay, plus or
--                   minus one-off amounts, less what's marked paid from it.
-- finance_pay       each person's pay into joint checking: how much and how
--                   often (every 7 or 14 days from a pay date).
-- finance_bills     what's paid from joint checking every month (rent…).
-- finance_cards     credit cards: whose, the day payment is due, autopay.
--                   `name` matches the card's name in the Money app.
-- card_statements   sent from the Money app: each card statement's total and
--                   how it splits (family from joint, personal, owed to you,
--                   returns, not sorted). Totals only, never transactions.
-- finance_paid      a bill or card marked paid for a month, and how much of
--                   it came out of joint checking.
-- savings_jars      jars that split up joint savings, each with a goal.
-- finance_moves     money in or out: of joint checking (one-off amounts), or
--                   into and out of a savings jar (joint savings).
-- budget_lines      the monthly budget: a name, an amount, and which Money
--                   category counts towards it.
--
-- Everyone in the household sees and changes all of it. Safe to run twice.
-- =============================================================================

create table if not exists public.finance_checking (
  household_id uuid primary key references public.households (id) on delete cascade,
  balance      numeric(12, 2) not null check (abs(balance) < 1000000000),
  balance_on   date not null,
  updated_at   timestamptz not null default now()
);

create table if not exists public.finance_pay (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id    uuid not null references public.members (id) on delete cascade,
  amount       numeric(12, 2) not null check (amount > 0 and amount < 10000000),
  every_days   int not null check (every_days in (7, 14)),
  -- any one pay date; the others are every_days apart
  pay_on       date not null,
  unique (household_id, member_id)
);

create table if not exists public.finance_bills (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 40),
  emoji        text check (emoji is null or char_length(emoji) <= 16),
  amount       numeric(12, 2) not null check (amount > 0 and amount < 10000000),
  due_day      int not null check (due_day between 1 and 31),
  created_at   timestamptz not null default now()
);

create table if not exists public.finance_cards (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 40),
  owner_id     uuid references public.members (id) on delete set null,
  due_day      int not null check (due_day between 1 and 31),
  autopay      boolean not null default false,
  created_at   timestamptz not null default now()
);
create unique index if not exists finance_cards_name_once on public.finance_cards (household_id, lower(btrim(name)));

create table if not exists public.card_statements (
  household_id uuid not null references public.households (id) on delete cascade,
  card_name    text not null check (char_length(btrim(card_name)) between 1 and 40),
  period_from  date not null,
  period_to    date not null check (period_to >= period_from),
  total        numeric(12, 2) not null,
  family       numeric(12, 2) not null default 0,
  personal     numeric(12, 2) not null default 0,
  owed         numeric(12, 2) not null default 0,
  returns      numeric(12, 2) not null default 0,
  unsorted     numeric(12, 2) not null default 0,
  uploaded_by  uuid references public.members (id) on delete set null,
  uploaded_at  timestamptz not null default now(),
  primary key (household_id, card_name, period_to)
);

create table if not exists public.finance_paid (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind         text not null check (kind in ('card', 'bill')),
  ref_id       uuid not null,
  -- the month it was due: the first of that month
  month        date not null check (extract(day from month) = 1),
  amount       numeric(12, 2) not null check (amount >= 0 and amount < 10000000),
  -- how much of it came out of joint checking
  from_joint   numeric(12, 2) not null default 0 check (from_joint >= 0),
  paid_on      date not null default current_date,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  unique (household_id, kind, ref_id, month)
);

create table if not exists public.savings_jars (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 40),
  emoji        text check (emoji is null or char_length(emoji) <= 16),
  goal         numeric(12, 2) check (goal is null or (goal > 0 and goal < 1000000000)),
  created_at   timestamptz not null default now()
);

create table if not exists public.finance_moves (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  account      text not null check (account in ('checking', 'savings')),
  -- savings only: the jar it went into or came out of
  jar_id       uuid references public.savings_jars (id) on delete cascade,
  -- plus = money in, minus = money out
  amount       numeric(12, 2) not null check (amount <> 0 and abs(amount) < 100000000),
  note         text check (note is null or char_length(note) <= 120),
  moved_on     date not null default current_date,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  check ((account = 'savings') = (jar_id is not null))
);

create table if not exists public.budget_lines (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references public.households (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 1 and 40),
  emoji          text check (emoji is null or char_length(emoji) <= 16),
  -- the Money app category that counts towards it, e.g. 'Dining' for Eating out
  money_category text not null check (char_length(money_category) between 1 and 40),
  amount         numeric(12, 2) not null check (amount > 0 and amount < 10000000),
  created_at     timestamptz not null default now()
);
create unique index if not exists budget_lines_name_once on public.budget_lines (household_id, lower(btrim(name)));
create unique index if not exists savings_jars_name_once on public.savings_jars (household_id, lower(btrim(name)));

-- The same rule for every table: your household's rows only.
do $$
declare t text;
begin
  foreach t in array array['finance_checking', 'finance_pay', 'finance_bills', 'finance_cards', 'card_statements', 'finance_paid', 'savings_jars', 'finance_moves', 'budget_lines'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "members manage %s" on public.%I', t, t);
    execute format(
      'create policy "members manage %s" on public.%I for all to authenticated using (household_id in (select public.my_household_ids())) with check (household_id in (select public.my_household_ids()))',
      t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- People and jars pointed at must be in the same household as the row.
create or replace function public.finance_pay_check()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.members m where m.id = new.member_id and m.household_id = new.household_id) then
    raise exception 'that person is not in this household' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.finance_card_check()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.owner_id is not null and not exists (select 1 from public.members m where m.id = new.owner_id and m.household_id = new.household_id) then
    raise exception 'that person is not in this household' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.finance_move_check()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.jar_id is not null and not exists (select 1 from public.savings_jars j where j.id = new.jar_id and j.household_id = new.household_id) then
    raise exception 'that jar is not in this household' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists finance_pay_same_household on public.finance_pay;
create trigger finance_pay_same_household before insert or update on public.finance_pay for each row execute function public.finance_pay_check();
drop trigger if exists finance_cards_same_household on public.finance_cards;
create trigger finance_cards_same_household before insert or update on public.finance_cards for each row execute function public.finance_card_check();
drop trigger if exists finance_moves_same_household on public.finance_moves;
create trigger finance_moves_same_household before insert or update on public.finance_moves for each row execute function public.finance_move_check();
