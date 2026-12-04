-- =============================================================================
-- Let logged-in users reach the week 1 tables through the app.
-- =============================================================================
-- Postgres has two layers of permission:
--   1. GRANT: may this role touch the table at all?
--   2. Row-level security policies: which ROWS may it see or change?
--
-- Older Supabase projects granted (1) automatically on every new table. Newer
-- ones may not, which shows up as "permission denied for table members".
-- Granting explicitly works either way. Rows stay protected by the policies in
-- the previous migration.
--
-- Copy this pattern for every new table: grant to `authenticated` only, never `anon`.
-- =============================================================================

grant usage on schema public to authenticated;

grant select, update         on public.households to authenticated;
grant select, insert, update on public.members    to authenticated;
grant select, insert, update, delete on public.pets to authenticated;
