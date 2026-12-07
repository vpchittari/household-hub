-- =============================================================================
-- Photos of food (week 4)
--
-- A private storage bucket. Each photo lives at
--   <household id>/<food item id>/<timestamp>.jpg
-- and only members of that household can see, add or delete it.
-- The app shrinks photos to about 100 KB before uploading.
--
-- Safe to run more than once.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('food-photos', 'food-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "household reads food photos" on storage.objects;
create policy "household reads food photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'food-photos'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );

drop policy if exists "household adds food photos" on storage.objects;
create policy "household adds food photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'food-photos'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );

drop policy if exists "household deletes food photos" on storage.objects;
create policy "household deletes food photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'food-photos'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );
