-- =============================================================================
-- Three shopping lists instead of one.
--
--   grocery  - the weekly shop (shown on "Going shopping")
--   urgent   - get it soon; shown on Home until it's ticked off
--   wishlist - would be nice to have, no rush
--
-- Everything already on the list becomes a grocery item.
-- Safe to run more than once.
-- =============================================================================

alter table public.shopping_items
  add column if not exists list text not null default 'grocery';

alter table public.shopping_items drop constraint if exists shopping_items_list_check;
alter table public.shopping_items
  add constraint shopping_items_list_check check (list in ('grocery', 'urgent', 'wishlist'));

-- "Bought before" suggestions look back over bought items.
create index if not exists shopping_items_bought_idx on public.shopping_items (household_id, bought_at desc) where bought_at is not null;
