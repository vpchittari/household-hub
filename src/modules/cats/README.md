# Cats module

The Cats tab: everything the cats need, quick to read, with the household's own pictures.

| Screen | Path | File |
| --- | --- | --- |
| Dashboard: medicine, scooping, litter boxes, water/plates/feeder, grooming, supplies | `/cats` | `CatsScreen.tsx` |
| Set up cat care (filled in with this household's routine) | `/cats/setup` (`?only=medicine` adds just a medicine) | `CareSetup.tsx` |
| Manage: everything tracked, grooming cat by cat, to edit, add or stop | `/cats/manage` | `ManageCare.tsx` |
| Edit a care task or a dose | `/cats/task/:taskId` (`new` to add) | `ManageCare.tsx` |
| Edit a supply | `/cats/supply/:supplyId` (`new` to add) | `ManageCare.tsx` |
| Banners on Home | (Home page) | `HomeBanners.tsx` |

Shared pieces: `MedicineCard.tsx` (doses, the week's history, reorder), `ScoopCard.tsx` (today, and who scooped each day), `CareList.tsx` (a calm list: picture, name, one note), `SupplyRow.tsx` (count, bar, Opened / Bought), `DoneSheet.tsx` (who did it, and when).

**Calm by design:** no summary box and no legend. Only two flags stand out: ⏳ **Soon** (within 2 days) and ⚠️ **Due** (overdue shows as Due too). Everything else is a quiet grey "in 5 days", "✓ Today" or "Not logged yet".

**Pictures:** the household's own icons (`src/assets/cat-art`, background removed, 192 px WebP). Gray and pink litter boxes have a scoop picture (daily scooping) and a sponge picture (deep clean); the automatic box, fountain, plates, feeder, nail trimmer, toothpaste and pill bottle each have one. They show on the Chores tab too.

**Also chores:** scooping, deep cleans, the fountain, plates, the feeder, nails and teeth are area `cats`, and the Chores tab (and its Home card) lists areas `chores` and `cats` together. Medicine isn't a chore and stays on the Cats tab.

**Medicine:** today's morning and evening doses, each showing the time and who gave it. A dose already given can't be given twice: tapping it says so (with Undo if it was a mistake). Doses are due from 6 am and 5 pm, and late after 11 am and 10 pm. Below that, the last 7 days: each person's picture for a dose given, ✕ for a missed one. **Time to order more** only appears once the last order is 14 days old (the short end of "every 2–3 weeks"); **Ordered** logs the new one and hides it again.

**Scooping:** one daily task for all the boxes (not the automatic one, which cleans itself; it only gets a monthly deep clean). Today shows who scooped and when (tap for "Scooped again" or Undo); below, the last 7 days with each person's picture (×2 when scooped twice). Tap an empty day to log it late.

**Litter boxes / Water, plates & feeder / Grooming:** one row each (grooming rows show the cat's picture on the corner). Tap, pick who and when (default: you, just now), Done. Undo appears for a few seconds.

**Grooming, cat by cat:** in set up, Nail trim and Brush teeth each list the cats they're for; later, Manage has Nails and Teeth chips for each cat. Off hides the task (history kept); on brings it back.

**Supplies:** how many boxes, bags or cases you have, counting the one in use. **Opened a new one** counts down; on the last one it turns orange and goes on the shared shopping list. **Bought more** adds some and ticks it off the list.

**Home:** a banner for each dose that's due, with a one-tap **✓ Given**, and one "Cats need" banner for a medicine to reorder or a supply on its last one. Cleaning shows in the Chores card.

**Tables:** cat care and medicine are ordinary repeating tasks (`tasks` with area `cats` or `meds`, plus `care` and `interval_max`), so who did what is in `task_completions` like chores. Supplies are in `pet_supplies`. See `supabase/migrations/20261212000001_cat_care.sql`.
