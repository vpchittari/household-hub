-- =============================================================================
-- Receipts (week 11): scanned grocery receipts.
--
-- grocery_trips gains what a receipt says: each line (name, the receipt's own
-- text, quantity, price, and whether it's food, household, cat or other), the
-- tax, and up to 3 photos of the receipt.
--
-- Photos live in the private "receipts" bucket at
--   <household id>/<trip id>/<n>.jpg
-- and only members of that household can see, add or delete them.
--
-- Safe to run more than once.
-- =============================================================================

alter table public.grocery_trips
  add column if not exists tax numeric(8, 2) check (tax is null or (tax >= 0 and tax < 10000)),
  -- [{ "name": text, "raw": text, "quantity": int, "price": number|null, "kind": "food"|"household"|"cat"|"other" }]
  add column if not exists items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 150),
  add column if not exists receipt_paths text[] not null default '{}' check (cardinality(receipt_paths) <= 3);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 3145728, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "household reads receipts" on storage.objects;
create policy "household reads receipts"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );

drop policy if exists "household adds receipts" on storage.objects;
create policy "household adds receipts"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );

drop policy if exists "household deletes receipts" on storage.objects;
create policy "household deletes receipts"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );
