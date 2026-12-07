# core/kitchen

Kitchen inventory logic, kept free of screens so it can be tested on its own (`kitchen.test.ts`).

| File | What |
| --- | --- |
| `places.ts` | The six places: fridge, freezer, pantry, spice rack, fruits & veggies, other |
| `foods.ts` | Food groups with icons, usual place and shelf life; the catalog of common groceries; `foodDefaults(name)` and `guessCategory(name)` |
| `freshness.ts` | `getFreshness` (fresh / soon / old / none), labels, sort order |
| `levels.ts` | Full / Half / Low / Out, and `finishOne` |
| `parse.ts` | Reads pasted lists: "2 salmon", "milk, eggs", "- bread" |
| `putAway.ts` | `planPutAway`: which lines become new items and which restock existing ones |
| `photos.ts` | Shrink a photo to about 100 KB, upload it, delete old ones |
| `hooks.ts` | Data: `useFoodItems`, `usePutAway`, `useUpdateFood` (updates the screen instantly), `useSetFoodPhoto`, `useDeleteFood`, `usePhotoUrls` |

**Shelf-life rules** (days, unopened, editable per item): fruit and veg 7, milk 14, eggs 21, pantry staples 730. Raw fish, chicken and meat 2 in the fridge; frozen fish 3–6 months, frozen chicken 9 months.

**Photos** are private: the bucket only lets members of a household read their own folder, and the app shows them through links that last an hour.
