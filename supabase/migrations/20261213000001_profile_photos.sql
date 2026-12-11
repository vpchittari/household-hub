-- =============================================================================
-- Photos for people and cats (week 7)
--
-- members.photo_path / pets.photo_path: a real photo, used instead of the
-- emoji or drawn cat face when set. Photos live in the private
-- "profile-photos" storage bucket at
--   <household id>/<members|pets>/<id>/<timestamp>.jpg
-- and only members of that household can see, add or delete them. The app
-- crops them square and shrinks them to about 30 KB before uploading.
--
-- Safe to run more than once.
-- =============================================================================

alter table public.members add column if not exists photo_path text check (length(photo_path) <= 300);
alter table public.pets    add column if not exists photo_path text check (length(photo_path) <= 300);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "household reads profile photos" on storage.objects;
create policy "household reads profile photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );

drop policy if exists "household adds profile photos" on storage.objects;
create policy "household adds profile photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );

drop policy if exists "household deletes profile photos" on storage.objects;
create policy "household deletes profile photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] in (select h::text from public.my_household_ids() h)
  );
