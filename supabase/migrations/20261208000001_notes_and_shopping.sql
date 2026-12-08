-- =============================================================================
-- Notes and the shopping list (week 5)
--
-- notes: brain dumps. Each is sorted (automatically, or by you) into a kind:
--   buy, todo, reminder, gift, money, packing, thought
-- and is either 'me' (only the person who wrote it can see it, enforced
-- here, not just hidden in the app) or 'everyone' in the household.
--
-- * remind_on: show a banner on Home from this date until it's done.
-- * event_on:  when the thing itself happens ("sibling visits Saturday").
-- * checklist: [{ "text": "...", "done": false }] for multi-part notes.
-- * sorted_by: pending (the phone's quick guess; AI sorting still to run),
--              rules (the phone's guess is final), ai, or you.
--
-- shopping_items: the one shared shopping list. "Buy tissues" notes add to
-- it. Private notes (like gift ideas) never do.
--
-- note-photos bucket: <household id>/<user id>/<note id>/<timestamp>.jpg.
-- You can see your own photos, plus photos on notes you're allowed to see.
--
-- Safe to run more than once.
-- =============================================================================

create table if not exists public.notes (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  author_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text         text not null check (length(trim(text)) between 1 and 2000),
  title        text check (length(title) <= 120),
  icon         text check (length(icon) <= 16),
  kind         text not null default 'thought'
               check (kind in ('buy', 'todo', 'reminder', 'gift', 'money', 'packing', 'thought')),
  visibility   text not null default 'me' check (visibility in ('me', 'everyone')),
  remind_on    date,
  event_on     date,
  amount       numeric(10, 2) check (amount >= 0),
  person       text check (length(person) <= 60),
  checklist    jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  photo_path   text check (length(photo_path) <= 300 and photo_path like household_id::text || '/%'),
  sorted_by    text not null default 'rules' check (sorted_by in ('pending', 'rules', 'ai', 'you')),
  done_at      timestamptz,
  done_by      uuid references public.members (id) on delete set null,
  updated_at   timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create index if not exists notes_household_created_idx on public.notes (household_id, created_at desc);

drop trigger if exists notes_touch on public.notes;
create trigger notes_touch
  before update on public.notes
  for each row execute function public.touch_updated_at();

alter table public.notes enable row level security;

-- See: shared notes in your household, and your own private ones.
drop policy if exists "read shared and own notes" on public.notes;
create policy "read shared and own notes"
  on public.notes for select to authenticated
  using (
    household_id in (select public.my_household_ids())
    and (visibility = 'everyone' or author_id = auth.uid())
  );

-- Write: only as yourself.
drop policy if exists "add own notes" on public.notes;
create policy "add own notes"
  on public.notes for insert to authenticated
  with check (household_id in (select public.my_household_ids()) and author_id = auth.uid());

-- Change: anyone can tick off a shared note; private ones only by their writer.
-- Nobody can turn someone else's shared note private (it would vanish for them).
drop policy if exists "change shared and own notes" on public.notes;
create policy "change shared and own notes"
  on public.notes for update to authenticated
  using (
    household_id in (select public.my_household_ids())
    and (visibility = 'everyone' or author_id = auth.uid())
  )
  with check (
    household_id in (select public.my_household_ids())
    and (visibility = 'everyone' or author_id = auth.uid())
  );

drop policy if exists "delete shared and own notes" on public.notes;
create policy "delete shared and own notes"
  on public.notes for delete to authenticated
  using (
    household_id in (select public.my_household_ids())
    and (visibility = 'everyone' or author_id = auth.uid())
  );

grant select, insert, update, delete on public.notes to authenticated;

-- The writer can't be changed after the fact.
create or replace function public.keep_note_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.author_id := old.author_id;
  new.household_id := old.household_id;
  return new;
end;
$$;

drop trigger if exists notes_keep_author on public.notes;
create trigger notes_keep_author
  before update on public.notes
  for each row execute function public.keep_note_author();


-- -----------------------------------------------------------------------------
-- Shopping list (shared by the whole household)
-- -----------------------------------------------------------------------------
create table if not exists public.shopping_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 80),
  note_id      uuid references public.notes (id) on delete set null,
  bought_at    timestamptz,
  bought_by    uuid references public.members (id) on delete set null,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid()
);

create index if not exists shopping_items_household_idx on public.shopping_items (household_id, bought_at);

alter table public.shopping_items enable row level security;

drop policy if exists "members manage shopping" on public.shopping_items;
create policy "members manage shopping"
  on public.shopping_items for all to authenticated
  using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

grant select, insert, update, delete on public.shopping_items to authenticated;


-- -----------------------------------------------------------------------------
-- Photos on notes (e.g. the thing he liked, for Christmas)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('note-photos', 'note-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Your own photos, or a photo on a note you can see. (The notes table's own
-- rules decide which notes you can see, so a private note's photo stays private.)
drop policy if exists "read note photos" on storage.objects;
create policy "read note photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'note-photos'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
    and (
      (storage.foldername(name))[2] = auth.uid()::text
      or exists (select 1 from public.notes n where n.photo_path = storage.objects.name)
    )
  );

drop policy if exists "add own note photos" on storage.objects;
create policy "add own note photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'note-photos'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "delete own note photos" on storage.objects;
create policy "delete own note photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'note-photos'
    and (storage.foldername(name))[2] = auth.uid()::text
  );
