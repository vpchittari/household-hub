# Kitchen module

The Kitchen tab: what's in the fridge, freezer, pantry, spice rack, fruit bowl and anywhere else, with photos.

**Food · Meals · Recipes** at the top (`KitchenTabs.tsx`): this module is Food; Meals and Recipes are the meals module (`src/modules/meals`).

| Screen | Path | File |
| --- | --- | --- |
| Kitchen (Just shopped, Use soon, the six places) | `/kitchen` | `KitchenScreen.tsx` |
| One place, e.g. the fridge | `/kitchen/:place` | `PlaceScreen.tsx` |
| Just shopped (add groceries) | `/kitchen/add` (`?place=fridge` puts everything there) | `JustShopped.tsx` |
| Just shopped → **📷 From a receipt** (when Gemini is on) | `/kitchen/meals/receipt` | `modules/meals/ReceiptScreen.tsx` |
| One item: photo, how much is left, packs, details | `/kitchen/item/:itemId` | `FoodDetail.tsx` |
| Card on Home (use soon) | (Home page) | `HomeCard.tsx` |

Shared pieces: `FoodTile.tsx` (tile, level bar, picture), `PhotoPicker.tsx` (camera or library, shrinks the photo), `PlaceArt.tsx` (the six drawings).

**Adding groceries (Just shopped)**
- Type a food and press return; "2 salmon" adds two. Suggestions show things you've had before first (so milk restocks your milk), then about 200 common groceries.
- **Paste a list:** one per line or separated by commas. Bullets, checkboxes and "x2" are understood (`core/kitchen/parse.ts`).
- The app fills in the icon, the place and how long it keeps (`core/kitchen/foods.ts`). Raw fish, chicken and meat get a Fridge / Freezer switch, since that changes how long they keep.
- The same food twice becomes ×2. Tap the picture to add a photo.
- **Put away** saves everything (`core/kitchen/putAway.ts`): new things are added; things you have are restocked. Unsaved lines survive closing the app (photos don't).

**Each item**
- **How much is left:** Full, Half, Low, Out. **Packs:** ×2 and so on. **Finished one** opens the next pack, or marks the last one Out.
- Out items stay (with their photo) under "Ran out", ready to restock. **Delete for good** removes the item and its photo.
- **Freshness** (`core/kitchen/freshness.ts`): from the oldest pack's purchase date and "keeps for about N days". In the last fifth of that time it's "use soon"; after it, "check it".

**Tables:** `food_items`; photos in the private `food-photos` storage bucket. See `supabase/migrations/20261207000001_kitchen.sql` and `20261207000002_food_photos_storage.sql`.

**Coming:** receipt scanning with Gemini, food tags ("iron"), recipes that use what you have.
